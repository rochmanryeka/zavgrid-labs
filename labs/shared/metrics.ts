import { createHash } from 'node:crypto';

export function sha256Short(input: string, length = 16): string {
  return createHash('sha256').update(input, 'utf8').digest('hex').slice(0, length);
}

/**
 * Computes binary Recall@K over unique document IDs.
 * Recall@K = (# of relevant docs appearing in top-K unique retrieved docs) / (# of relevant docs)
 */
export function computeRecallAtK(
  retrievedDocIds: string[],
  relevantDocIds: string[],
  k: number
): number {
  if (relevantDocIds.length === 0) return 0;
  const relevantSet = new Set(relevantDocIds);
  const topUniqueDocs: string[] = [];
  const seen = new Set<string>();

  for (const docId of retrievedDocIds) {
    if (!seen.has(docId)) {
      seen.add(docId);
      topUniqueDocs.push(docId);
      if (topUniqueDocs.length >= k) break;
    }
  }

  let hits = 0;
  for (const docId of topUniqueDocs) {
    if (relevantSet.has(docId)) hits += 1;
  }
  return hits / relevantSet.size;
}

/**
 * Computes Mean Reciprocal Rank @ K over unique retrieved doc IDs.
 */
export function computeMrrAtK(
  retrievedDocIds: string[],
  relevantDocIds: string[],
  k: number
): number {
  if (relevantDocIds.length === 0) return 0;
  const relevantSet = new Set(relevantDocIds);
  const seen = new Set<string>();
  let rank = 0;

  for (const docId of retrievedDocIds) {
    if (seen.has(docId)) continue;
    seen.add(docId);
    rank += 1;
    if (rank > k) break;
    if (relevantSet.has(docId)) {
      return 1 / rank;
    }
  }
  return 0;
}

/**
 * Computes binary nDCG@K over unique retrieved doc IDs.
 */
export function computeNdcgAtK(
  retrievedDocIds: string[],
  relevantDocIds: string[],
  k: number
): number {
  if (relevantDocIds.length === 0) return 0;
  const relevantSet = new Set(relevantDocIds);
  const seen = new Set<string>();
  let dcg = 0;
  let rank = 0;

  for (const docId of retrievedDocIds) {
    if (seen.has(docId)) continue;
    seen.add(docId);
    rank += 1;
    if (rank > k) break;
    if (relevantSet.has(docId)) {
      dcg += 1 / Math.log2(rank + 1);
    }
  }

  const idealHits = Math.min(relevantSet.size, k);
  let idcg = 0;
  for (let i = 1; i <= idealHits; i += 1) {
    idcg += 1 / Math.log2(i + 1);
  }
  return idcg > 0 ? dcg / idcg : 0;
}

export function computePercentile(values: number[], percentile: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((percentile / 100) * sorted.length) - 1)
  );
  return sorted[idx];
}

export function round(value: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function sigmoid(logit: number): number {
  if (logit >= 0) {
    const z = Math.exp(-logit);
    return 1 / (1 + z);
  }
  const z = Math.exp(logit);
  return z / (1 + z);
}

export function cosineSimilarity(a: Float32Array | number[], b: Float32Array | number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    const va = a[i];
    const vb = b[i];
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

/**
 * Computes binary Cohen's Kappa inter-rater reliability between human labels
 * and automated judge predictions.
 */
export function computeCohensKappa(params: {
  tp: number;
  tn: number;
  fp: number;
  fn: number;
}): { agreementRate: number; kappa: number } {
  const { tp, tn, fp, fn } = params;
  const total = tp + tn + fp + fn;
  if (total === 0) return { agreementRate: 0, kappa: 0 };

  const po = (tp + tn) / total;
  const humanPos = (tp + fn) / total;
  const humanNeg = (tn + fp) / total;
  const judgePos = (tp + fp) / total;
  const judgeNeg = (tn + fn) / total;
  const pe = humanPos * judgePos + humanNeg * judgeNeg;

  if (Math.abs(1 - pe) < 1e-12) {
    return { agreementRate: po, kappa: po === 1 ? 1 : 0 };
  }
  return { agreementRate: po, kappa: (po - pe) / (1 - pe) };
}
