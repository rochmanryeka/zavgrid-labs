# Zavgrid Labs (`labs.zavgrid.com`)

Applied AI Engineering R&D Lab & Portfolio built with **Astro 7**, **React 19**, **Tailwind CSS v4**, and the **Zavgrid Grid Modular 3x3** architecture paired with an exclusive **Quantum Cyan (`#007F99`)** lab accent theme.

## Quick Start

```powershell
cd projects/zavgrid-labs
npm install
npm run dev
```

## Build & Verification

```powershell
npm run bench:rag        # Re-run real EXP-001 Hybrid RAG benchmark (Okapi BM25 + ONNX MiniLM + MS-MARCO Reranker)
npm run bench:harness    # Re-run real EXP-002 Deterministic Agent Harness benchmark (18 fault-stress tasks)
npm run eval:gate:ci     # Re-run real EXP-003 Judge Calibration (DeBERTa-v3 NLI) & strict CI regression gate
npm run bench:compaction # Re-run real EXP-004 25-turn Context Compaction, KV Prefix Cache & Routing benchmark
npm run typecheck
npm run check
npm run build
```

## Real-Data R&D Roadmap

See [`docs/REAL_DATA_RD_PLAN.md`](./docs/REAL_DATA_RD_PLAN.md) for the full phased plan turning every experiment into reproducible measured benchmark artifacts (`src/data/generated/*.json`).

## Adding New AI Experiments & Notes

- **Add an experiment case study:** Append a new entry to `src/data/experiments.ts`. Both English (`/experiments/<slug>`) and Indonesian (`/id/eksperimen/<slug>`) static pages are generated automatically on build.
- **Add a lab note:** Append a new entry to `src/data/notes.ts`.
- **Update personal contact/profile links:** Edit `EN_COPY.brand` and `ID_COPY.brand` (GitHub, Upwork, LinkedIn, Email) in `src/i18n/content.ts`.
