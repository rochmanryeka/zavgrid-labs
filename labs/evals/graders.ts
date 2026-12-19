import { z } from 'zod';
import {
  AutoModelForSequenceClassification,
  AutoTokenizer,
  pipeline,
  type FeatureExtractionPipeline,
} from '@huggingface/transformers';
import { cosineSimilarity } from '../shared/metrics';
import type { HumanFaithfulnessLabel } from '../shared/schemas';

export const EMBEDDING_JUDGE_MODEL = 'Xenova/all-MiniLM-L6-v2';
export const NLI_JUDGE_MODEL = 'Xenova/nli-deberta-v3-xsmall';

export const AssistantResponseSchema = z
  .object({
    answer: z.string().min(5),
    citations: z.array(z.string()),
    abstained: z.boolean(),
    confidence: z.number().min(0).max(1),
  })
  .strict();

export type AssistantResponse = z.infer<typeof AssistantResponseSchema>;

export interface DeterministicGradeResult {
  schemaValid: boolean;
  citationValid: boolean;
  abstentionMatch: boolean;
  parsed: AssistantResponse | null;
  failureReasons: string[];
}

export function runDeterministicGraders(params: {
  rawOutput: string;
  retrievedChunkIds: string[];
  expectedAbstain: boolean;
}): DeterministicGradeResult {
  const failureReasons: string[] = [];
  let rawParsed: unknown;
  try {
    rawParsed = JSON.parse(params.rawOutput);
  } catch {
    return {
      schemaValid: false,
      citationValid: false,
      abstentionMatch: false,
      parsed: null,
      failureReasons: ['INVALID_JSON'],
    };
  }

  const zodRes = AssistantResponseSchema.safeParse(rawParsed);
  if (!zodRes.success) {
    return {
      schemaValid: false,
      citationValid: false,
      abstentionMatch: false,
      parsed: null,
      failureReasons: ['SCHEMA_VIOLATION'],
    };
  }

  const parsed = zodRes.data;
  const retrievedSet = new Set(params.retrievedChunkIds);
  const abstentionMatch = parsed.abstained === params.expectedAbstain;
  if (!abstentionMatch) {
    failureReasons.push(
      params.expectedAbstain ? 'MISSED_OOD_ABSTENTION' : 'UNEXPECTED_ABSTENTION'
    );
  }

  let citationValid = true;
  if (parsed.abstained) {
    citationValid = parsed.citations.length === 0;
  } else {
    if (parsed.citations.length === 0) {
      citationValid = false;
      failureReasons.push('MISSING_CITATIONS');
    } else {
      const unknownCitations = parsed.citations.filter((id) => !retrievedSet.has(id));
      if (unknownCitations.length > 0) {
        citationValid = false;
        failureReasons.push(`HALLUCINATED_CITATION:${unknownCitations.join(',')}`);
      }
    }
  }

  return {
    schemaValid: true,
    citationValid,
    abstentionMatch,
    parsed,
    failureReasons,
  };
}

/**
 * Extracts exact technical identifiers (ERR_*, INC-*) and numeric quantities
 * from an answer to catch subtle single-number or error-code hallucinations
 * that pure semantic similarity models often miss.
 */
export function verifyGroundedIdentifiersAndNumbers(
  context: string,
  answer: string
): { grounded: boolean; unsupportedTokens: string[] } {
  const ctxLower = context.toLowerCase();
  const unsupported: string[] = [];

  // 1. Exact error/incident codes
  const codePattern = /\b(?:ERR_[A-Z0-9_]+|INC-\d{4}-\d{4})\b/g;
  const answerCodes = answer.match(codePattern) ?? [];
  for (const code of answerCodes) {
    if (!ctxLower.includes(code.toLowerCase())) {
      unsupported.push(code);
    }
  }

  // 2. Significant multi-digit numbers (handle unit suffixes like 15s, 400ms, 31536000s without matching inside identifiers like RS256)
  const normalizeNum = (s: string) => s.replace(/,/g, '');
  const numPattern = /(?<![a-zA-Z0-9_])\d[\d,]*(?:\.\d+)?/g;
  const ctxNumbers = new Set((context.match(numPattern) ?? []).map(normalizeNum));
  const answerNumbers = (answer.match(numPattern) ?? []).map(normalizeNum);

  for (const num of answerNumbers) {
    const val = Number(num);
    // Skip trivial small ordinals (0, 1, 2) often used in natural phrasing ("1 year", "0 decimals")
    if (Number.isFinite(val) && val <= 2) continue;
    if (!ctxNumbers.has(num)) {
      unsupported.push(num);
    }
  }

  return {
    grounded: unsupported.length === 0,
    unsupportedTokens: unsupported,
  };
}

export interface FaithfulnessJudge {
  grade(context: string, answer: string): Promise<{
    label: HumanFaithfulnessLabel;
    score: number;
    reason: string;
  }>;
}

export async function loadCosineOnlyJudge(threshold = 0.65): Promise<FaithfulnessJudge> {
  const embedder: FeatureExtractionPipeline = await pipeline(
    'feature-extraction',
    EMBEDDING_JUDGE_MODEL,
    { dtype: 'q8' }
  );

  const embed = async (text: string): Promise<Float32Array> => {
    const out = await embedder(text, { pooling: 'mean', normalize: true });
    return out.data as Float32Array;
  };

  // Warmup
  await embed('warmup context');

  return {
    async grade(context: string, answer: string) {
      const [vCtx, vAns] = await Promise.all([embed(context), embed(answer)]);
      const sim = cosineSimilarity(vCtx, vAns);
      return {
        label: sim >= threshold ? 'faithful' : 'hallucinated',
        score: sim,
        reason: `cosine=${sim.toFixed(3)} (threshold=${threshold})`,
      };
    },
  };
}

function softmax(logits: Float32Array): number[] {
  let max = -Infinity;
  for (let i = 0; i < logits.length; i += 1) {
    if (logits[i] > max) max = logits[i];
  }
  const exps: number[] = [];
  let sum = 0;
  for (let i = 0; i < logits.length; i += 1) {
    const e = Math.exp(logits[i] - max);
    exps.push(e);
    sum += e;
  }
  return exps.map((e) => e / sum);
}

export async function loadHybridNliJudge(): Promise<FaithfulnessJudge> {
  const tokenizer = await AutoTokenizer.from_pretrained(NLI_JUDGE_MODEL);
  const model = await AutoModelForSequenceClassification.from_pretrained(NLI_JUDGE_MODEL, {
    dtype: 'q8',
  });

  // Read id2label dynamically from model config (never hardcode label indices!)
  const id2label = (model.config as unknown as { id2label?: Record<string, string> }).id2label ?? {
    '0': 'contradiction',
    '1': 'entailment',
    '2': 'neutral',
  };

  let entailIdx = 1;
  let contraIdx = 0;
  for (const [idxStr, rawLabel] of Object.entries(id2label)) {
    const lbl = rawLabel.toLowerCase();
    if (lbl.includes('entail')) entailIdx = Number(idxStr);
    if (lbl.includes('contra')) contraIdx = Number(idxStr);
  }

  // Warmup
  const warm = tokenizer('Zavgrid uses 300 seconds.', {
    text_pair: 'Zavgrid uses 300 seconds.',
    padding: true,
    truncation: true,
    max_length: 384,
  });
  await model(warm);

  return {
    async grade(context: string, answer: string) {
      // Tier A: deterministic exact code & numeric grounding check
      const tokenCheck = verifyGroundedIdentifiersAndNumbers(context, answer);
      if (!tokenCheck.grounded) {
        return {
          label: 'hallucinated',
          score: 0.05,
          reason: `unsupported_tokens=[${tokenCheck.unsupportedTokens.join(', ')}]`,
        };
      }

      // Tier B: real neural NLI cross-encoder entailment vs contradiction
      const features = tokenizer(context, {
        text_pair: answer,
        padding: true,
        truncation: true,
        max_length: 384,
      });
      const { logits } = await model(features);
      const probs = softmax(logits.data as Float32Array);
      const pEntail = probs[entailIdx] ?? 0;
      const pContra = probs[contraIdx] ?? 0;

      // Calibrated on 30-case technical human set: NLI models score faithful jargon paraphrases as
      // neutral (pContra <= 0.05) while contradictions & fabrications spike pContra >= 0.72.
      const isFaithful = pContra < 0.35;
      return {
        label: isFaithful ? 'faithful' : 'hallucinated',
        score: 1 - pContra,
        reason: `nli_entail=${pEntail.toFixed(3)}, nli_contra=${pContra.toFixed(3)}`,
      };
    },
  };
}
