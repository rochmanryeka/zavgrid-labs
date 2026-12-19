import type { LabNote } from '@/i18n/types';

export const LAB_NOTES: LabNote[] = [
  {
    id: 'NOTE-01',
    slug: 'hybrid-retrieval-technical-docs',
    track: 'rag',
    date: '2026-12-10',
    readTime: '4 min',
    title: {
      en: 'Why Pure Vector Search Fails on Technical Docs (and How Hybrid RRF Fixes It)',
      id: 'Mengapa Pencarian Vector Murni Gagal di Dokumen Teknis (dan Solusi Hybrid RRF)',
    },
    summary: {
      en: 'Dense embeddings excel at paraphrased concepts, but struggle with exact error codes, identifiers, and schema fields. Combining BM25 with Reciprocal Rank Fusion closes the gap cleanly.',
      id: 'Dense embeddings unggul pada konsep parafrase, namun lemah pada kode error eksak, identifier, dan field skema. Menggabungkan BM25 dengan Reciprocal Rank Fusion menutup celah ini secara rapi.',
    },
    takeaways: [
      {
        en: 'Measure Recall@5 separately from generation quality so retrieval gaps are never disguised as prompt bugs.',
        id: 'Ukur Recall@5 terpisah dari kualitas generasi agar celah retrieval tidak disalahartikan sebagai bug prompt.',
      },
      {
        en: 'Use RRF (1 / (k + rank)) with k=60 instead of fragile manual score normalization.',
        id: 'Gunakan RRF (1 / (k + rank)) dengan k=60 dibanding normalisasi skor manual yang rapuh.',
      },
      {
        en: 'Add a lightweight cross-encoder reranker only on the top-20 fused candidates to stay within latency budgets.',
        id: 'Tambahkan cross-encoder reranker hanya pada 20 kandidat teratas hasil fusi agar latensi tetap terkendali.',
      },
    ],
    sections: [
      {
        heading: { en: 'The Exact-Token Blind Spot', id: 'Titik Buta Token Eksak' },
        body: {
          en: 'When a user searches for "ERR_WEBHOOK_422" or "zav-radius-md", dense embedding models compress tokens into semantic neighborhoods. Two completely different error codes can end up nearly equidistant in vector space. BM25 lexical search solves this exact-match lookup deterministically in milliseconds.',
          id: 'Saat pengguna mencari "ERR_WEBHOOK_422" atau "zav-radius-md", model dense embedding memadatkan token ke ruang semantik. Dua kode error yang berbeda total bisa berada hampir sejajar. Pencarian leksikal BM25 menyelesaikan pencocokan eksak ini secara deterministik dalam hitungan milidetik.',
        },
      },
      {
        heading: { en: 'Minimal RRF Implementation', id: 'Implementasi RRF Minimalis' },
        body: {
          en: 'Reciprocal Rank Fusion requires zero corpus-specific calibration and merges any number of retrieval lists cleanly:',
          id: 'Reciprocal Rank Fusion tidak membutuhkan kalibrasi khusus per korpus dan menggabungkan berbagai daftar retrieval dengan bersih:',
        },
        code: `function reciprocalRankFusion(lists: string[][], k = 60): Map<string, number> {
  const scores = new Map<string, number>();
  for (const rankedIds of lists) {
    rankedIds.forEach((docId, index) => {
      const prev = scores.get(docId) ?? 0;
      scores.set(docId, prev + 1 / (k + index + 1));
    });
  }
  return scores;
}`,
      },
    ],
  },
  {
    id: 'NOTE-02',
    slug: 'harness-before-prompt-tuning',
    track: 'harness',
    date: '2026-12-14',
    readTime: '5 min',
    title: {
      en: 'Harness Engineering First: Reliability Lives Outside the Prompt',
      id: 'Harness Engineering Terlebih Dahulu: Keandalan Ada di Luar Prompt',
    },
    summary: {
      en: 'Prompt tweaking hits diminishing returns quickly. Real production agent reliability comes from typed tool boundaries, bounded execution envelopes, structured error feedback, and replayable traces.',
      id: 'Tweaking prompt cepat menemui batas hasil. Keandalan agen di produksi datang dari kontrak tool bertipe, batas eksekusi ketat, umpan balik error terstruktur, dan trace yang bisa di-replay.',
    },
    takeaways: [
      {
        en: 'Treat every LLM tool call like untrusted external user input — validate with Zod/JSON Schema before executing.',
        id: 'Perlakukan tiap tool call LLM seperti input eksternal tak tepercaya — validasi dengan Zod/JSON Schema sebelum dieksekusi.',
      },
      {
        en: 'Cap steps, runtime, and token spend in code, never solely via prompt instructions.',
        id: 'Batasi jumlah langkah, waktu eksekusi, dan belanja token di level kode, bukan sekadar instruksi prompt.',
      },
      {
        en: 'Log every state transition as structured JSON so every production incident turns into a permanent eval test case.',
        id: 'Catat tiap transisi state sebagai JSON terstruktur agar setiap insiden produksi langsung menjadi kasus uji eval permanen.',
      },
    ],
    sections: [
      {
        heading: { en: 'The Four Walls of a Production Harness', id: 'Empat Dinding Harness Produksi' },
        body: {
          en: 'Before iterating on system prompt phrasing, lock down four deterministic invariants in your orchestration code: (1) Budget Envelope (max steps, max tokens, timeout), (2) Typed Tool Contracts, (3) Actionable Recovery Messages on validation/network failure, and (4) Structured Trace Emission. Once these four walls exist, prompt and model upgrades become safe, measurable swaps.',
          id: 'Sebelum mengutak-atik kalimat system prompt, kunci empat invarian deterministik di kode orkestrasi: (1) Amplop Budget (maks langkah, maks token, timeout), (2) Kontrak Tool Bertipe, (3) Pesan Pemulihan Terarah saat error validasi/jaringan, dan (4) Emisi Trace Terstruktur. Setelah empat dinding ini berdiri, upgrade prompt dan model menjadi aman dan terukur.',
        },
      },
    ],
  },
  {
    id: 'NOTE-03',
    slug: 'golden-eval-set-playbook',
    track: 'evals',
    date: '2026-12-16',
    readTime: '3 min',
    title: {
      en: 'Building a 30-Case Golden Eval Suite in One Afternoon',
      id: 'Membangun 30 Kasus Uji Golden Eval dalam Satu Sore',
    },
    summary: {
      en: 'You do not need an enterprise eval platform on day one. A versioned JSONL file, deterministic code assertions, and one binary faithfulness rubric immediately eliminate blind prompt edits.',
      id: 'Anda tidak butuh platform eval besar sejak hari pertama. Satu file JSONL terversi, asersi kode deterministik, dan satu rubrik faithfulness biner langsung menghilangkan tebak-tebakan saat mengubah prompt.',
    },
    takeaways: [
      {
        en: 'Split cases into 50% core happy paths, 30% messy real queries, and 20% adversarial/out-of-scope abstention tests.',
        id: 'Bagi kasus uji menjadi 50% skenario inti, 30% query nyata yang berantakan, dan 20% uji abstensi/adversarial.',
      },
      {
        en: 'Run deterministic checks (schema, citations, latency) before spending tokens on LLM judges.',
        id: 'Jalankan cek deterministik (skema, sitasi, latensi) sebelum memakai token untuk LLM judge.',
      },
    ],
    sections: [
      {
        heading: { en: 'Why Small Eval Suites Win', id: 'Mengapa Suite Eval Ringkas Lebih Efektif' },
        body: {
          en: 'Teams often postpone evaluation because they assume they need 1,000 labeled rows. In practice, 30 sharp, curated examples that run in under 60 seconds get executed on every pull request — catching broken schemas, citation drops, and latency spikes before clients ever notice.',
          id: 'Banyak tim menunda evaluasi karena merasa butuh 1.000 data berlabel. Nyatanya, 30 contoh tajam yang selesai di bawah 60 detik akan benar-benar dijalankan di setiap pull request — menangkap skema rusak, penurunan sitasi, dan lonjakan latensi sebelum klien menyadarinya.',
        },
      },
    ],
  },
];
