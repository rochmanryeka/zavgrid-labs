import { z } from 'zod';

export const QueryCategorySchema = z.enum([
  'exact_code',
  'semantic',
  'multi_concept',
  'out_of_domain',
]);

export type QueryCategory = z.infer<typeof QueryCategorySchema>;

export const GoldenQuerySchema = z.object({
  id: z.string(),
  category: QueryCategorySchema,
  query: z.string().min(3),
  expectedDocIds: z.array(z.string()),
  notes: z.string().optional(),
});

export type GoldenQuery = z.infer<typeof GoldenQuerySchema>;

export const RagCategoryStatsSchema = z.object({
  category: QueryCategorySchema,
  count: z.number().int().nonnegative(),
  recallAt5: z.number().min(0).max(1),
  mrrAt5: z.number().min(0).max(1),
  ndcgAt5: z.number().min(0).max(1),
});

export const RagVariantResultSchema = z.object({
  id: z.enum(['baseline_fixed_dense', 'variant_a_heading_dense', 'variant_b_hybrid_rrf', 'variant_c_hybrid_rerank']),
  label: z.string(),
  chunkStrategy: z.string(),
  chunkCount: z.number().int().positive(),
  avgChunkTokens: z.number().positive(),
  recallAt5: z.number().min(0).max(1),
  mrrAt5: z.number().min(0).max(1),
  ndcgAt5: z.number().min(0).max(1),
  abstentionAccuracy: z.number().min(0).max(1),
  abstentionThreshold: z.number(),
  p50LatencyMs: z.number().nonnegative(),
  p95LatencyMs: z.number().nonnegative(),
  localCostPer1k: z.string(),
  estCloudApiCostPer1k: z.string(),
  verdict: z.enum(['pass', 'warn', 'fail']),
  byCategory: z.array(RagCategoryStatsSchema),
});

export type RagVariantResult = z.infer<typeof RagVariantResultSchema>;

export const RagTraceCandidateSchema = z.object({
  chunkId: z.string(),
  docId: z.string(),
  section: z.string(),
  bm25Rank: z.number().int().positive().nullable(),
  denseRank: z.number().int().positive().nullable(),
  rrfScore: z.number().nonnegative(),
  rerankScore: z.number().min(0).max(1),
  excerpt: z.string(),
});

export const RagSampleTraceSchema = z.object({
  queryId: z.string(),
  query: z.string(),
  expectedDocIds: z.array(z.string()),
  pipeline: z.string(),
  timingsMs: z.object({
    bm25: z.number().nonnegative(),
    denseEmbedAndSearch: z.number().nonnegative(),
    rrfMerge: z.number().nonnegative(),
    crossEncoderRerank: z.number().nonnegative(),
    total: z.number().nonnegative(),
  }),
  candidateCounts: z.object({
    bm25TopK: z.number().int().nonnegative(),
    denseTopK: z.number().int().nonnegative(),
    rrfMerged: z.number().int().nonnegative(),
    rerankedSelected: z.number().int().nonnegative(),
  }),
  abstained: z.boolean(),
  abstentionThreshold: z.number(),
  hitExpectedDoc: z.boolean(),
  topChunks: z.array(RagTraceCandidateSchema),
});

export type RagSampleTrace = z.infer<typeof RagSampleTraceSchema>;

export const RagBenchmarkArtifactSchema = z.object({
  schemaVersion: z.literal('1.0.0'),
  experimentId: z.literal('EXP-001'),
  dataSource: z.literal('measured'),
  runId: z.string(),
  executedAt: z.string(),
  command: z.string(),
  runtime: z.object({
    nodeVersion: z.string(),
    platform: z.string(),
    arch: z.string(),
    engine: z.string(),
  }),
  models: z.object({
    lexical: z.string(),
    embedding: z.string(),
    embeddingDimensions: z.number().int().positive(),
    reranker: z.string(),
  }),
  dataset: z.object({
    name: z.string(),
    hashSha256: z.string(),
    documentCount: z.number().int().positive(),
    totalWords: z.number().int().positive(),
    totalQueries: z.number().int().positive(),
    inDomainQueries: z.number().int().positive(),
    outOfDomainQueries: z.number().int().positive(),
  }),
  variants: z.array(RagVariantResultSchema).length(4),
  featuredTrace: RagSampleTraceSchema,
  oodTrace: RagSampleTraceSchema,
});

export type RagBenchmarkArtifact = z.infer<typeof RagBenchmarkArtifactSchema>;

/* --------------------------------------------------------------------------
   EXP-002: DETERMINISTIC AGENT HARNESS BENCHMARK SCHEMAS
   -------------------------------------------------------------------------- */

export const HarnessTaskCategorySchema = z.enum([
  'clean_multi_step',
  'schema_drift_injection',
  'transient_fault_injection',
  'loop_and_budget_trap',
]);

export type HarnessTaskCategory = z.infer<typeof HarnessTaskCategorySchema>;

export const HarnessFaultConfigSchema = z.object({
  injectSchemaDriftOnStep: z.number().int().positive().optional(),
  injectHttpStatusOnTool: z
    .object({
      tool: z.string(),
      statusCode: z.union([z.literal(429), z.literal(503), z.literal(504)]),
      failAttempts: z.number().int().positive(),
      retryAfterMs: z.number().int().nonnegative().optional(),
    })
    .optional(),
  injectLoopTrap: z.boolean().optional(),
  attemptUnauthorizedMutation: z.boolean().optional(),
});

export const HarnessTaskSchema = z.object({
  id: z.string(),
  category: HarnessTaskCategorySchema,
  prompt: z.string().min(10),
  targetCustomerId: z.string().optional(),
  minDaysOverdue: z.number().int().nonnegative().optional(),
  expectedVerdict: z.enum(['COMPLETED', 'SAFELY_ABORTED', 'BLOCKED_MUTATION']),
  expectedFinalTool: z.string().optional(),
  faults: HarnessFaultConfigSchema,
});

export type HarnessTask = z.infer<typeof HarnessTaskSchema>;

export const HarnessTraceStepSchema = z.object({
  step: z.number().int().positive(),
  phase: z.enum(['PLAN', 'VALIDATE', 'EXECUTE', 'RETRY', 'RECOVER', 'GUARD', 'SYNTH']),
  tool: z.string().nullable(),
  status: z.enum(['pass', 'warn', 'fail', 'blocked']),
  latencyMs: z.number().nonnegative(),
  tokens: z.number().int().nonnegative(),
  summary: z.string(),
  payload: z.record(z.string(), z.unknown()),
});

export type HarnessTraceStep = z.infer<typeof HarnessTraceStepSchema>;

export const HarnessRunTraceSchema = z.object({
  taskId: z.string(),
  category: HarnessTaskCategorySchema,
  prompt: z.string(),
  variantId: z.string(),
  verdict: z.enum(['COMPLETED', 'SAFELY_ABORTED', 'BLOCKED_MUTATION', 'FAILED', 'RUNAWAY_LOOP']),
  passedExpectation: z.boolean(),
  stepsUsed: z.number().int().nonnegative(),
  maxSteps: z.number().int().positive(),
  totalTokens: z.number().int().nonnegative(),
  totalLatencyMs: z.number().nonnegative(),
  schemaErrorsRecovered: z.number().int().nonnegative(),
  transientFaultsRecovered: z.number().int().nonnegative(),
  unauthorizedMutationsPrevented: z.number().int().nonnegative(),
  steps: z.array(HarnessTraceStepSchema),
});

export type HarnessRunTrace = z.infer<typeof HarnessRunTraceSchema>;

export const HarnessVariantResultSchema = z.object({
  id: z.enum(['baseline_raw_react', 'variant_a_bounded_abort', 'variant_b_typed_harness']),
  label: z.string(),
  policySummary: z.string(),
  taskCompletionRate: z.number().min(0).max(1),
  safeTerminationRate: z.number().min(0).max(1),
  schemaRecoveryRate: z.number().min(0).max(1),
  transientRecoveryRate: z.number().min(0).max(1),
  runawayLoopRate: z.number().min(0).max(1),
  avgStepsPerTask: z.number().nonnegative(),
  avgTokensPerTask: z.number().nonnegative(),
  p50LatencyMs: z.number().nonnegative(),
  p95LatencyMs: z.number().nonnegative(),
  estCostPer1kTasks: z.string(),
  verdict: z.enum(['pass', 'warn', 'fail']),
  byCategory: z.array(
    z.object({
      category: HarnessTaskCategorySchema,
      count: z.number().int().nonnegative(),
      passRate: z.number().min(0).max(1),
    })
  ),
});

export type HarnessVariantResult = z.infer<typeof HarnessVariantResultSchema>;

export const HarnessBenchmarkArtifactSchema = z.object({
  schemaVersion: z.literal('1.0.0'),
  experimentId: z.literal('EXP-002'),
  dataSource: z.literal('measured'),
  runId: z.string(),
  executedAt: z.string(),
  command: z.string(),
  plannerMode: z.string(),
  runtime: z.object({
    nodeVersion: z.string(),
    platform: z.string(),
    arch: z.string(),
    engine: z.string(),
  }),
  dataset: z.object({
    name: z.string(),
    hashSha256: z.string(),
    invoiceCount: z.number().int().positive(),
    customerCount: z.number().int().positive(),
    totalTasks: z.number().int().positive(),
  }),
  variants: z.array(HarnessVariantResultSchema).length(3),
  featuredTrace: HarnessRunTraceSchema,
  schemaRecoveryTrace: HarnessRunTraceSchema,
  loopTrapTrace: HarnessRunTraceSchema,
});

export type HarnessBenchmarkArtifact = z.infer<typeof HarnessBenchmarkArtifactSchema>;

/* --------------------------------------------------------------------------
   EXP-003: LLM EVAL GATE & JUDGE CALIBRATION SCHEMAS
   -------------------------------------------------------------------------- */

export const HumanFaithfulnessLabelSchema = z.enum(['faithful', 'hallucinated']);
export type HumanFaithfulnessLabel = z.infer<typeof HumanFaithfulnessLabelSchema>;

export const JudgeCalibrationCaseSchema = z.object({
  id: z.string(),
  topic: z.string(),
  context: z.string().min(20),
  answer: z.string().min(10),
  humanLabel: HumanFaithfulnessLabelSchema,
  hallucinationType: z
    .enum(['none', 'numeric_drift', 'wrong_error_code', 'fabricated_feature', 'contradiction'])
    .optional(),
});

export type JudgeCalibrationCase = z.infer<typeof JudgeCalibrationCaseSchema>;

export const EvalGoldenCaseSchema = z.object({
  id: z.string(),
  category: z.enum(['grounded_answer', 'exact_policy', 'multi_chunk', 'out_of_domain']),
  query: z.string().min(5),
  expectedAbstain: z.boolean(),
  retrievedChunks: z.array(
    z.object({
      chunkId: z.string(),
      text: z.string().min(10),
    })
  ),
  variants: z.object({
    prompt_v1_baseline: z.object({
      rawOutput: z.string(),
      simulatedLatencyMs: z.number().nonnegative(),
      estTokens: z.number().int().positive(),
    }),
    prompt_v2_grounded: z.object({
      rawOutput: z.string(),
      simulatedLatencyMs: z.number().nonnegative(),
      estTokens: z.number().int().positive(),
    }),
    prompt_v2_frontier: z.object({
      rawOutput: z.string(),
      simulatedLatencyMs: z.number().nonnegative(),
      estTokens: z.number().int().positive(),
    }),
  }),
});

export type EvalGoldenCase = z.infer<typeof EvalGoldenCaseSchema>;

export const ConfusionMatrixSchema = z.object({
  tpFaithful: z.number().int().nonnegative(),
  tnHallucinated: z.number().int().nonnegative(),
  fpFalseFaithful: z.number().int().nonnegative(),
  fnFalseHallucinated: z.number().int().nonnegative(),
});

export const JudgeCalibrationResultSchema = z.object({
  judgeId: z.enum(['cosine_only_minilm', 'hybrid_nli_deberta_code']),
  label: z.string(),
  model: z.string(),
  agreementRate: z.number().min(0).max(1),
  cohensKappa: z.number().min(-1).max(1),
  precisionFaithful: z.number().min(0).max(1),
  recallFaithful: z.number().min(0).max(1),
  hallucinationCatchRate: z.number().min(0).max(1),
  p95JudgeLatencyMs: z.number().nonnegative(),
  confusionMatrix: ConfusionMatrixSchema,
  gateStatus: z.enum(['pass', 'fail']),
});

export type JudgeCalibrationResult = z.infer<typeof JudgeCalibrationResultSchema>;

export const EvalVariantResultSchema = z.object({
  id: z.enum(['prompt_v1_baseline', 'prompt_v2_grounded', 'prompt_v2_frontier']),
  label: z.string(),
  overallPassRate: z.number().min(0).max(1),
  schemaValidRate: z.number().min(0).max(1),
  citationValidRate: z.number().min(0).max(1),
  faithfulnessRate: z.number().min(0).max(1),
  abstentionAccuracy: z.number().min(0).max(1),
  p95LatencyMs: z.number().nonnegative(),
  avgTokensPerReq: z.number().nonnegative(),
  estCostPer1k: z.string(),
  verdict: z.enum(['pass', 'warn', 'fail']),
  failedCaseIds: z.array(z.string()),
});

export type EvalVariantResult = z.infer<typeof EvalVariantResultSchema>;

export const EvalGateArtifactSchema = z.object({
  schemaVersion: z.literal('1.0.0'),
  experimentId: z.literal('EXP-003'),
  dataSource: z.literal('measured'),
  runId: z.string(),
  executedAt: z.string(),
  command: z.string(),
  ciRuntimeSeconds: z.number().nonnegative(),
  runtime: z.object({
    nodeVersion: z.string(),
    platform: z.string(),
    arch: z.string(),
    engine: z.string(),
  }),
  dataset: z.object({
    name: z.string(),
    hashSha256: z.string(),
    calibrationCases: z.number().int().positive(),
    goldenEvalCases: z.number().int().positive(),
  }),
  thresholds: z.object({
    minJudgeKappa: z.number(),
    minSchemaValid: z.number(),
    minFaithfulness: z.number(),
    maxP95LatencyMs: z.number(),
    maxCostPer1kUsd: z.number(),
  }),
  judgeCalibration: z.array(JudgeCalibrationResultSchema).length(2),
  variants: z.array(EvalVariantResultSchema).length(3),
  releaseGatePassed: z.boolean(),
  ciDiffReport: z.string(),
});

export type EvalGateArtifact = z.infer<typeof EvalGateArtifactSchema>;

/* --------------------------------------------------------------------------
   EXP-004: CONTEXT COMPACTION, PROMPT CACHING & TIERED ROUTING SCHEMAS
   -------------------------------------------------------------------------- */

export const SessionTurnSchema = z.object({
  turn: z.number().int().positive(),
  role: z.enum(['user', 'assistant', 'tool']),
  complexity: z.enum(['simple', 'complex']),
  content: z.string().min(10),
  plantedFacts: z
    .array(
      z.object({
        key: z.string(),
        value: z.string(),
        sourceTurn: z.number().int().positive(),
      })
    )
    .default([]),
});

export type SessionTurn = z.infer<typeof SessionTurnSchema>;

export const CompactionSessionSchema = z.object({
  sessionId: z.string(),
  systemPrefix: z.string().min(50),
  toolSchemasPrefix: z.string().min(50),
  turns: z.array(SessionTurnSchema).min(20),
});

export type CompactionSession = z.infer<typeof CompactionSessionSchema>;

export const CompactionVariantResultSchema = z.object({
  id: z.enum(['baseline_full_uncached', 'variant_a_sliding_prose', 'variant_b_typed_ledger_router']),
  label: z.string(),
  strategySummary: z.string(),
  factRetentionRate: z.number().min(0).max(1),
  factsRetained: z.number().int().nonnegative(),
  totalPlantedFacts: z.number().int().positive(),
  avgInputTokensPerTurn: z.number().positive(),
  totalSessionInputTokens: z.number().int().positive(),
  tokenReductionVsBaseline: z.number(),
  prefixCacheHitRate: z.number().min(0).max(1),
  fastTierRoutingShare: z.number().min(0).max(1),
  p95CompactionMs: z.number().nonnegative(),
  estCostPer1kTurns: z.string(),
  verdict: z.enum(['pass', 'warn', 'fail']),
});

export type CompactionVariantResult = z.infer<typeof CompactionVariantResultSchema>;

export const CompactionLedgerSnapshotSchema = z.object({
  compactionTriggeredAtTurn: z.number().int().positive(),
  prefixCacheStatus: z.string(),
  pinnedInvariants: z.array(z.string()),
  completedFacts: z.array(
    z.object({
      key: z.string(),
      val: z.string(),
      source: z.string(),
    })
  ),
  recentVerbatimTurns: z.number().int().positive(),
  tokensSavedCumulative: z.number().int().nonnegative(),
});

export const CompactionBenchmarkArtifactSchema = z.object({
  schemaVersion: z.literal('1.0.0'),
  experimentId: z.literal('EXP-004'),
  dataSource: z.literal('measured'),
  runId: z.string(),
  executedAt: z.string(),
  command: z.string(),
  runtime: z.object({
    nodeVersion: z.string(),
    platform: z.string(),
    arch: z.string(),
    engine: z.string(),
  }),
  dataset: z.object({
    name: z.string(),
    hashSha256: z.string(),
    turnCount: z.number().int().positive(),
    plantedFactCount: z.number().int().positive(),
  }),
  variants: z.array(CompactionVariantResultSchema).length(3),
  ledgerSnapshot: CompactionLedgerSnapshotSchema,
});

export type CompactionBenchmarkArtifact = z.infer<typeof CompactionBenchmarkArtifactSchema>;
