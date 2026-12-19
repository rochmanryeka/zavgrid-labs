# Zavgrid Labs — Real-Data & R&D Development Plan

Dokumen ini menjadi roadmap teknis untuk mengubah `projects/zavgrid-labs` (`labs.zavgrid.com`) dari scaffold portfolio simulasi menjadi **lab riset & rekayasa AI berbasis data terukur (real & reproducible)** yang siap diaudit oleh klien Upwork maupun tim engineering saat proses rekrutmen.

---

## 1. Prinsip Arsitektur: 2-Tier Real-Data Architecture

Agar seluruh metrik di website **100% asli, reproducible, dan hemat biaya ($0 hosting, kebal dari abuse API key publik)**, `zavgrid-labs` menggunakan arsitektur 2-tier:

1. **Tier 1 — Real Offline R&D Engine → Verified Build Artifacts (Prioritas Utama)**
   - Kode eksperimen nyata (`TypeScript` / Node.js) dijalankan terhadap korpus dokumen, golden evaluation dataset, dan model sungguhan (neural embeddings ONNX lokal via `@huggingface/transformers`, atau LLM/Embedding API).
   - Setiap eksekusi runner (`npm run bench:rag`, `npm run eval:harness`, dst.) mengeluarkan artefak JSON tervalidasi Zod ke `src/data/generated/*.json`.
   - Artefak menyimpan metadata lengkap: `runId`, `executedAt`, `datasetHash`, `models`, `runtime`, metrik terukur (`Recall@5`, `MRR@5`, `nDCG@5`, `Abstention Accuracy`, `p50/p95 latency`), serta **real execution trace**.
   - Website Astro membaca langsung `src/data/generated/*.json` pada saat build.

2. **Tier 2 — Live Interactive Workbench (Tahap Lanjutan)**
   - **In-browser neural retrieval ($0 biaya API):** `@huggingface/transformers` (WASM/WebGPU) + Okapi BM25 asli di browser pada `/workbench`.
   - **Opsional BYOK / Rate-Limited Endpoint:** untuk menjalankan generasi LLM & agent harness secara live menggunakan API key pengguna sendiri.

---

## 2. Roadmap Eksekusi Bertahap

### Fase 0 — Pondasi Artefak & Kejujuran Data *(Status: Completed)*
- [x] Menyimpan roadmap ini di `docs/REAL_DATA_RD_PLAN.md`.
- [x] Menambahkan klasifikasi sumber data eksplisit pada setiap eksperimen di UI (`MEASURED` vs `SIMULATED`) lengkap dengan metadata provenance (tanggal run, model, ukuran dataset, dan hash korpus).
- [x] Menyiapkan struktur direktori R&D:
  ```text
  projects/zavgrid-labs/
  ├── docs/
  │   └── REAL_DATA_RD_PLAN.md
  ├── labs/
  │   ├── shared/              # Kontrak Zod, hashing, utilitas metrik (Recall, MRR, nDCG, p95)
  │   ├── datasets/            # Korpus dokumen nyata + golden Q&A evaluation sets
  │   └── runners/             # Runner benchmark & eval executable
  └── src/
      └── data/
          └── generated/       # Artefak JSON real hasil run yang dibaca Astro
  ```
- [x] Menambahkan validasi skema Zod untuk `RagBenchmarkArtifact` sehingga UI Astro tidak pernah menerima data cacat.

---

### Fase 1 — R&D #1: Real Hybrid RAG & Retrieval Benchmark (`EXP-001`) *(Status: Completed)*
- [x] Membangun korpus 20 dokumen Markdown teknis nyata (`labs/datasets/exp-001-rag/corpus/`) & 40 golden evaluation queries (`golden-queries.json`).
- [x] Mengimplementasikan Okapi BM25 asli, Heading-Aware Chunker, Dense Embeddings (`Xenova/all-MiniLM-L6-v2`), RRF (`k=60`), dan Cross-Encoder Reranker (`Xenova/ms-marco-MiniLM-L-6-v2`) di `labs/runners/bench-rag.ts`.
- [x] Menghasilkan artefak tervalidasi Zod `src/data/generated/exp-001-rag.json` dan menghubungkannya ke `EXP-001` serta Hero `PipelineTracePreview`.

---

### Fase 2 — R&D #2: Deterministic Agent Harness Benchmark (`EXP-002`) *(Status: Completed)*
- [x] Membangun sandbox database billing B2B nyata (`labs/datasets/exp-002-harness/sandbox-data.json`) & 18 skenario stress test (`tasks.json`: clean, schema drift, HTTP 429/503/504, loop trap, dan unapproved mutation).
- [x] Mengimplementasikan 5 kontrak tool bertipe Zod + fault injector (`labs/harness/tools.ts`) dan finite state machine engine (`labs/harness/engine.ts`) dengan SHA-256 signature loop guard, guided Zod error feedback, bounded backoff retry, dan mutating-tool approval gate.
- [x] Menjalankan benchmark 3 kebijakan (`Baseline Raw ReAct`, `Variant A Bounded Abort`, `Variant B Zavgrid Typed Harness`) melalui `npm run bench:harness` → `src/data/generated/exp-002-harness.json`.
- [x] Menghubungkan artefak `EXP-002` ke halaman detail studi kasus, Hero `PipelineTracePreview`, dan mode **Measured Replay (`TASK-14` & `TASK-15`)** di `/workbench`.
- [ ] *(Opsional lanjutan Fase 2.5)* Menambahkan live API adapter (Gemini / OpenAI) di atas sandbox 18-tugas yang sama untuk perbandingan antar model frontier.

---

### Fase 3 — R&D #3: LLM Eval Gate & Judge Calibration (`EXP-003`) *(Status: Completed)*
- [x] Menyusun 30 kasus berlabel manusia (`labs/datasets/exp-003-evals/judge-calibration-set.json`) & 24 kasus regresi emas 3-varian (`golden-eval-cases.json`).
- [x] Mengimplementasikan Tier-1 deterministic graders (Zod schema, validitas sitasi, abstensi OOD, verifikator token/angka sadar-satuan) dan Tier-2 neural judges (`Xenova/all-MiniLM-L6-v2` cosine vs `Xenova/nli-deberta-v3-xsmall` NLI) di `labs/evals/graders.ts`.
- [x] Menjalankan kalibrasi Cohen's Kappa (`κ=0.502` Cosine FAIL vs `κ=1.000` Hybrid NLI PASS) dan CI gate strict melalui `npm run eval:gate:ci` → `src/data/generated/exp-003-evals.json`.
- [x] Menghubungkan artefak `EXP-003` ke halaman studi kasus, Hero `PipelineTracePreview` (ketiga tab Hero kini 100% `MEASURED`), dan panel **Judge Calibration Matrix** di `/workbench`.

---

### Fase 4 — R&D #4 & Upgraded Real Workbench (`EXP-004` + Tier 2) *(Status: Completed)*
- [x] Membangun transkrip sesi agen 25-turn (`labs/datasets/exp-004-compaction/session-25-turns.json`) dengan 14 invarian/fakta tertanam + runner `npm run bench:compaction` (`labs/runners/bench-compaction.ts`).
- [x] Mengukur byte-exact KV prefix cache hits (`0.0%` vs `76.6%`), retensi fakta (`14.3%` prose summary vs `100.0%` Typed Fact Ledger), penghematan token (`-28.3%`), dan penghematan biaya (`$4.37 -> $0.38/1k turn`, `-91.3%`) → `src/data/generated/exp-004-compaction.json`.
- [x] Menghubungkan artefak `EXP-004` ke halaman studi kasus (seluruh 4/4 eksperimen kini 100% `MEASURED`).
- [x] Meng-upgrade Tab 1 RAG di `/workbench` menggunakan mesin Okapi BM25 + RRF asli (`labs/shared/bm25.ts`) serta strip referensi trace neural ONNX terukur `EXP-001` (`Q-01` & `Q-36`).

---

## 3. Backlog R&D Tambahan (High-Demand di Upwork & Rekrutmen)

| ID | Topik R&D | Fokus Pembuktian |
| --- | --- | --- |
| `EXP-005` | **Dirty Document / Invoice → Strict JSON** | Perbandingan Vision LLM vs OCR + Text LLM pada PDF/struk tidak terstruktur (field-level F1 & biaya/1k dokumen). |
| `EXP-006` | **Indirect Prompt Injection Red-Teaming** | Pengujian ketahanan pipeline RAG & Agent terhadap dokumen beracun + evaluasi lapisan sanitasi/guardrail. |
| `EXP-007` | **Single-Agent vs Multi-Agent Study** | Analisis biaya, latensi, dan akurasi: kapan cukup 1 agent bertipe vs arsitektur orchestrator-worker. |

---

## 4. Perintah Eksekusi (Reproducibility)

```powershell
cd projects/zavgrid-labs

# Fase 1 — Menjalankan benchmark Hybrid RAG nyata (BM25 + ONNX Dense + RRF + Cross-Encoder)
npm run bench:rag

# Fase 2 — Menjalankan benchmark Deterministic Agent Harness nyata (18 fault-stress tasks)
npm run bench:harness

# Fase 3 — Menjalankan kalibrasi Judge (Cohen's Kappa) & CI Eval Regression Gate
npm run eval:gate
npm run eval:gate:ci   # Mode strict (exit code 1 jika regresi atau kappa < 0.78)

# Fase 4 — Menjalankan benchmark Context Compaction, Prefix Caching & Tiered Routing (25-turn)
npm run bench:compaction

# Validasi tipe & build website Astro dengan artefak terbaru
npm run typecheck
npm run check
npm run build
```
