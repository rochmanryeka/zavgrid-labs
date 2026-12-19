export type Locale = 'en' | 'id';

export type RouteKey =
  | 'home'
  | 'experiments'
  | 'workbench'
  | 'notes'
  | 'about';

export type ExperimentTrack = 'rag' | 'harness' | 'evals' | 'llm-ops';

export type ExperimentStatus = 'interactive' | 'benchmark' | 'architecture';

export type DataSourceKind = 'measured' | 'simulated';

export interface ExperimentProvenance {
  runId: string;
  executedAt: string;
  datasetName: string;
  datasetHash: string;
  documentCount: number;
  queryCount: number;
  models: string[];
  runtimeEngine: string;
  command: string;
}

export interface LocalizedText {
  en: string;
  id: string;
}

export interface ExperimentMetric {
  label: LocalizedText;
  value: string;
  delta?: string;
}

export interface ArchitectureStage {
  id: string;
  label: string;
  sublabel: LocalizedText;
  accent?: boolean;
}

export interface TradeoffRow {
  decision: LocalizedText;
  alternative: LocalizedText;
  rationale: LocalizedText;
}

export interface BenchmarkRow {
  variant: string;
  primaryScore: string;
  secondaryScore: string;
  p95Latency: string;
  costPer1k: string;
  verdict: 'pass' | 'warn' | 'fail';
}

export interface LabExperiment {
  id: string;
  slug: string;
  track: ExperimentTrack;
  status: ExperimentStatus;
  dataSource: DataSourceKind;
  provenance?: ExperimentProvenance;
  updatedAt: string;
  workbenchTab?: 'rag' | 'harness' | 'evals';
  title: LocalizedText;
  summary: LocalizedText;
  problem: LocalizedText;
  constraints: LocalizedText[];
  stack: string[];
  metrics: ExperimentMetric[];
  architecture: ArchitectureStage[];
  tradeoffs: TradeoffRow[];
  benchmarkColumns: {
    primary: LocalizedText;
    secondary: LocalizedText;
  };
  benchmarks: BenchmarkRow[];
  traceTitle: LocalizedText;
  traceSnippet: string;
  lessons: LocalizedText[];
  nextIteration: LocalizedText;
}

export interface LabNote {
  id: string;
  slug: string;
  track: ExperimentTrack;
  date: string;
  readTime: string;
  title: LocalizedText;
  summary: LocalizedText;
  takeaways: LocalizedText[];
  sections: {
    heading: LocalizedText;
    body: LocalizedText;
    code?: string;
  }[];
}
