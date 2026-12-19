import type { DataSourceKind, ExperimentStatus, ExperimentTrack, Locale } from './types';

export interface LabsUiCopy {
  brand: {
    name: string;
    domain: string;
    tagline: string;
    email: string;
    location: string;
    studioUrl: string;
    githubUrl: string;
    upworkUrl: string;
    linkedinUrl: string;
    copyright: string;
  };
  nav: {
    experiments: string;
    workbench: string;
    notes: string;
    about: string;
    hireCta: string;
    menuLabel: string;
    switchLangLabel: string;
  };
  seo: {
    home: { title: string; description: string };
    experiments: { title: string; description: string };
    workbench: { title: string; description: string };
    notes: { title: string; description: string };
    about: { title: string; description: string };
  };
  tracks: Record<ExperimentTrack, { label: string; short: string; description: string }>;
  statuses: Record<ExperimentStatus, string>;
  dataSources: Record<DataSourceKind, { badge: string; note: string }>;
  home: {
    eyebrow: string;
    headlineLine1: string;
    headlineLine2: string;
    subheadline: string;
    primaryCta: string;
    secondaryCta: string;
    availabilityLabel: string;
    tracksHeading: string;
    tracksSubheading: string;
    featuredHeading: string;
    featuredSubheading: string;
    viewAllExperiments: string;
    standardsEyebrow: string;
    standardsHeading: string;
    standards: { code: string; title: string; detail: string }[];
    ctaBannerEyebrow: string;
    ctaBannerTitle: string;
    ctaBannerBody: string;
    ctaBannerPrimary: string;
    ctaBannerSecondary: string;
  };
  experimentsPage: {
    eyebrow: string;
    title: string;
    subtitle: string;
    allTracks: string;
    searchPlaceholder: string;
    emptyState: string;
    openCaseStudy: string;
    openWorkbench: string;
    backToAll: string;
    problemHeading: string;
    constraintsHeading: string;
    architectureHeading: string;
    tradeoffsHeading: string;
    benchmarksHeading: string;
    traceHeading: string;
    lessonsHeading: string;
    nextIterationHeading: string;
    tryInWorkbench: string;
    discussSimilar: string;
    tableHeaders: {
      decision: string;
      alternative: string;
      rationale: string;
      variant: string;
      p95: string;
      cost: string;
      verdict: string;
    };
  };
  workbenchPage: {
    eyebrow: string;
    title: string;
    subtitle: string;
    localNote: string;
  };
  notesPage: {
    eyebrow: string;
    title: string;
    subtitle: string;
    takeawaysHeading: string;
  };
  aboutPage: {
    eyebrow: string;
    title: string;
    subtitle: string;
    roleBadge: string;
    bioParagraphs: string[];
    stackHeading: string;
    stackGroups: { category: string; items: string[] }[];
    engagementHeading: string;
    engagements: { title: string; scope: string; deliverables: string }[];
    contactHeading: string;
    contactSubheading: string;
    copyEmail: string;
    copiedEmail: string;
    ecosystemNote: string;
  };
  footer: {
    navHeading: string;
    tracksHeading: string;
    connectHeading: string;
    studioLinkLabel: string;
  };
}

export const EN_COPY: LabsUiCopy = {
  brand: {
    name: 'Zavgrid Labs',
    domain: 'labs.zavgrid.com',
    tagline:
      'Applied AI engineering lab & R&D portfolio documenting RAG pipelines, agent harness engineering, LLM evaluation suites, and production integration benchmarks.',
    email: 'labs@zavgrid.com',
    location: 'Indonesia · Remote Worldwide',
    studioUrl: 'https://studio.zavgrid.com',
    githubUrl: 'https://github.com/zavgrid',
    upworkUrl: 'https://www.upwork.com',
    linkedinUrl: 'https://www.linkedin.com',
    copyright: '© 2026 Zavgrid Labs. Part of the Zavgrid Software & Integration ecosystem.',
  },
  nav: {
    experiments: 'Experiments',
    workbench: 'Workbench',
    notes: 'Lab Notes',
    about: 'Profile & Hire',
    hireCta: 'Hire / Collaborate',
    menuLabel: 'Navigation Menu',
    switchLangLabel: 'Switch language',
  },
  seo: {
    home: {
      title: 'Zavgrid Labs — Applied AI Engineering, RAG, Evals & Agent Harness Portfolio',
      description:
        'Open AI engineering lab by Zavgrid. Live interactive workbenches, reproducible RAG & LLM benchmarks, deterministic agent harness architectures, and technical case studies.',
    },
    experiments: {
      title: 'AI Experiments & Benchmarks — Zavgrid Labs',
      description:
        'Filterable catalog of applied AI engineering experiments covering Hybrid RAG, Agent Harness guardrails, LLM Evals, and Token Optimization.',
    },
    workbench: {
      title: 'Interactive AI Workbench — RAG, Agent Harness & Eval Simulators | Zavgrid Labs',
      description:
        'Hands-on browser workbench to inspect RAG chunking & RRF retrieval, step through deterministic agent harness loops, and simulate LLM release gates.',
    },
    notes: {
      title: 'Engineering Lab Notes — Zavgrid Labs',
      description:
        'Concise technical field notes on retrieval engineering, agent harnesses, prompt caching, and golden evaluation datasets.',
    },
    about: {
      title: 'AI Engineer Profile & Collaboration — Zavgrid Labs',
      description:
        'Applied AI Engineer specializing in RAG systems, deterministic LLM harnesses, evaluation pipelines, and full-stack TypeScript/Python integration. Available for Upwork contracts and engineering roles.',
    },
  },
  tracks: {
    rag: {
      label: 'RAG & Retrieval',
      short: 'RAG',
      description:
        'Structure-aware chunking, Hybrid BM25 + dense vector RRF fusion, cross-encoder reranking, and strict grounded citation pipelines.',
    },
    harness: {
      label: 'Agent Harness',
      short: 'HARNESS',
      description:
        'Typed tool contracts, bounded step/token budgets, deterministic error recovery loops, and append-only replay traces.',
    },
    evals: {
      label: 'LLM Evaluation',
      short: 'EVALS',
      description:
        'Golden JSONL test suites, deterministic code graders, calibrated LLM-as-Judge rubrics, and automated CI regression gates.',
    },
    'llm-ops': {
      label: 'LLM Ops & Routing',
      short: 'LLM OPS',
      description:
        'Context compaction ledgers, prompt cache prefix engineering, latency ceilings, and tiered model cost routing.',
    },
  },
  statuses: {
    interactive: 'Interactive Demo',
    benchmark: 'Benchmarked',
    architecture: 'Architecture Spec',
  },
  dataSources: {
    measured: {
      badge: 'MEASURED',
      note: 'Generated from real local model execution & versioned golden evaluation dataset.',
    },
    simulated: {
      badge: 'SIMULATED',
      note: 'Architecture target & simulator baseline — scheduled for real R&D run per docs/REAL_DATA_RD_PLAN.md.',
    },
  },
  home: {
    eyebrow: 'ZAVGRID LABS · APPLIED AI ENGINEERING & R&D',
    headlineLine1: 'Applied AI Engineering.',
    headlineLine2: 'Measured in the Open.',
    subheadline:
      'A working engineering lab and portfolio focused on RAG systems, deterministic agent harnesses, and LLM evaluation pipelines — documented with live traces, trade-offs, and reproducible metrics.',
    primaryCta: 'Explore Experiments',
    secondaryCta: 'Open Workbench',
    availabilityLabel: 'Available for AI Engineering roles & Upwork contracts',
    tracksHeading: 'Research & Engineering Tracks',
    tracksSubheading:
      'Every experiment is scoped around production constraints: accuracy, p95 latency, predictable cost, and deterministic failure handling.',
    featuredHeading: 'Featured Lab Experiments',
    featuredSubheading:
      'Architecture write-ups paired with benchmark tables, execution traces, and engineering trade-offs.',
    viewAllExperiments: 'View all experiments',
    standardsEyebrow: 'ENGINEERING DISCIPLINE',
    standardsHeading: 'Built beyond prompt wrappers',
    standards: [
      {
        code: '01 / EVAL-FIRST',
        title: 'Measured Before Shipping',
        detail:
          'Every pipeline change is validated against versioned golden cases tracking faithfulness, schema validity, p95 latency, and cost per 1k requests.',
      },
      {
        code: '02 / HARNESS-GUARDED',
        title: 'Deterministic Boundaries',
        detail:
          'Strict JSON Schema / Zod validation, step ceilings, tool timeouts, and structured retry policies keep non-deterministic models safe in production.',
      },
      {
        code: '03 / COST-AWARE',
        title: 'Token & Cache Economics',
        detail:
          'Prompt cache prefix discipline, context compaction ledgers, and tiered model routing keep AI features economically viable at scale.',
      },
      {
        code: '04 / FULL-STACK',
        title: 'Production Integration Ready',
        detail:
          'Clean TypeScript/Python interfaces designed to drop directly into real web apps, APIs, webhooks, and CI/CD pipelines.',
      },
    ],
    ctaBannerEyebrow: 'COLLABORATION & HIRING',
    ctaBannerTitle: 'Need a reliable RAG system, agent harness, or LLM eval pipeline?',
    ctaBannerBody:
      'Available for focused Upwork engagements (architecture prototype to production integration) and Applied AI / Full-Stack AI Engineer roles.',
    ctaBannerPrimary: 'View Engineer Profile',
    ctaBannerSecondary: 'Try Interactive Workbench',
  },
  experimentsPage: {
    eyebrow: 'EXPERIMENT CATALOG',
    title: 'AI Experiments & Benchmarks',
    subtitle:
      'Structured technical case studies covering retrieval precision, harness reliability, evaluation gates, and token optimization.',
    allTracks: 'All Tracks',
    searchPlaceholder: 'Filter by keyword, stack, or ID (e.g. BM25, Zod, EXP-001)...',
    emptyState: 'No experiments match that filter. Try clearing the search or switching tracks.',
    openCaseStudy: 'Read Case Study',
    openWorkbench: 'Workbench',
    backToAll: 'All Experiments',
    problemHeading: 'Problem Statement',
    constraintsHeading: 'Production Constraints',
    architectureHeading: 'System Architecture',
    tradeoffsHeading: 'Engineering Decisions & Trade-offs',
    benchmarksHeading: 'Benchmark Comparison',
    traceHeading: 'Execution Trace & Contract',
    lessonsHeading: 'Key Engineering Lessons',
    nextIterationHeading: 'Next Iteration',
    tryInWorkbench: 'Open in Interactive Workbench',
    discussSimilar: 'Discuss a Similar System',
    tableHeaders: {
      decision: 'Chosen Design',
      alternative: 'Alternative Considered',
      rationale: 'Engineering Rationale',
      variant: 'Pipeline Variant',
      p95: 'p95 Latency',
      cost: 'Cost / 1k',
      verdict: 'Gate',
    },
  },
  workbenchPage: {
    eyebrow: 'INTERACTIVE WORKBENCH',
    title: 'Client-Side AI Engineering Simulators',
    subtitle:
      'Inspect chunk boundaries & hybrid RRF scoring, step through a bounded agent harness state machine, and tune LLM release gates directly in your browser.',
    localNote:
      'Runs 100% deterministically in-browser with zero API keys required — built to demonstrate the exact mechanics behind each lab experiment.',
  },
  notesPage: {
    eyebrow: 'ENGINEERING FIELD NOTES',
    title: 'Lab Notes & Patterns',
    subtitle:
      'Concise, practical notes distilled from building and evaluating RAG pipelines, agent harnesses, and LLM systems.',
    takeawaysHeading: 'Key Takeaways',
  },
  aboutPage: {
    eyebrow: 'APPLIED AI ENGINEER PROFILE',
    title: 'Engineering Reliable AI Systems from Prototype to Production',
    subtitle:
      'Bridging modern LLM capabilities with disciplined software engineering — structured retrieval, testable harnesses, observable evaluation gates, and clean full-stack delivery.',
    roleBadge: 'Open to Upwork Contracts & Applied AI Engineer Roles',
    bioParagraphs: [
      'Zavgrid Labs is my public R&D workspace and AI engineering portfolio under the Zavgrid Software & Integration ecosystem. Instead of listing abstract buzzwords, every capability is backed by a documented architecture, benchmark comparison, and interactive simulator.',
      'My work focuses on the hard engineering layer around foundation models: hybrid retrieval pipelines that do not hallucinate, deterministic tool-calling harnesses that recover cleanly from failures, and fast evaluation suites that catch regressions in CI.',
    ],
    stackHeading: 'Core Technical Stack',
    stackGroups: [
      {
        category: 'LLM & Agent Systems',
        items: ['OpenAI / Anthropic / Gemini APIs', 'Structured Outputs & Tool Calling', 'Deterministic State-Machine Harnesses', 'Context Compaction & Caching'],
      },
      {
        category: 'Retrieval & Knowledge (RAG)',
        items: ['PostgreSQL + pgvector', 'Hybrid BM25 + Dense RRF', 'Cross-Encoder Reranking', 'Structure-Aware Chunking & Citations'],
      },
      {
        category: 'Evaluation & Observability',
        items: ['Golden JSONL Eval Suites', 'Deterministic Schema Graders', 'LLM-as-Judge Rubrics', 'Latency / Token Cost Telemetry'],
      },
      {
        category: 'Full-Stack & Cloud Delivery',
        items: ['TypeScript & Node.js', 'Python (FastAPI / Eval Scripts)', 'Astro, React & Tailwind CSS', 'Cloudflare Workers / Pages & CI/CD'],
      },
    ],
    engagementHeading: 'How We Can Work Together',
    engagements: [
      {
        title: 'RAG & Knowledge System Build',
        scope: 'Upwork Fixed / Milestone · 2–4 weeks',
        deliverables: 'Document ingestion, hybrid retrieval + rerank pipeline, citation verification UI, and a 30+ case benchmark report.',
      },
      {
        title: 'Agent Harness & Workflow Automation',
        scope: 'Upwork Contract / Retainer · 2–6 weeks',
        deliverables: 'Typed tool contracts, bounded execution harness, API/webhook integration, error recovery policies, and trace logging.',
      },
      {
        title: 'Applied AI / Full-Stack AI Engineer Role',
        scope: 'Full-Time / Remote Engineering Team',
        deliverables: 'End-to-end ownership of AI features — from retrieval/eval architecture to production frontend and backend shipping.',
      },
    ],
    contactHeading: 'Direct Channels',
    contactSubheading:
      'Share your system requirements, role description, or Upwork brief — I respond with concrete architecture questions and timeline options.',
    copyEmail: 'Copy email',
    copiedEmail: 'Copied',
    ecosystemNote:
      'Looking for full SME business websites, operational apps, or enterprise integration services? Visit Zavgrid Software & Integration at studio.zavgrid.com.',
  },
  footer: {
    navHeading: 'Lab',
    tracksHeading: 'Research Tracks',
    connectHeading: 'Connect',
    studioLinkLabel: 'Zavgrid Studio',
  },
};

export const ID_COPY: LabsUiCopy = {
  brand: {
    name: 'Zavgrid Labs',
    domain: 'labs.zavgrid.com',
    tagline:
      'Laboratorium rekayasa AI terapan & portofolio R&D yang mendokumentasikan pipeline RAG, agent harness engineering, suite evaluasi LLM, dan benchmark integrasi produksi.',
    email: 'labs@zavgrid.com',
    location: 'Indonesia · Remote Global',
    studioUrl: 'https://studio.zavgrid.com',
    githubUrl: 'https://github.com/zavgrid',
    upworkUrl: 'https://www.upwork.com',
    linkedinUrl: 'https://www.linkedin.com',
    copyright: '© 2026 Zavgrid Labs. Bagian dari ekosistem Zavgrid Software & Integration.',
  },
  nav: {
    experiments: 'Eksperimen',
    workbench: 'Workbench',
    notes: 'Catatan Lab',
    about: 'Profil & Kolaborasi',
    hireCta: 'Kolaborasi / Hire',
    menuLabel: 'Menu Navigasi',
    switchLangLabel: 'Ganti bahasa',
  },
  seo: {
    home: {
      title: 'Zavgrid Labs — Portofolio Applied AI Engineering, RAG, Evals & Agent Harness',
      description:
        'Lab rekayasa AI terbuka dari Zavgrid. Workbench interaktif, benchmark RAG & LLM terukur, arsitektur agent harness deterministik, dan studi kasus teknis.',
    },
    experiments: {
      title: 'Eksperimen & Benchmark AI — Zavgrid Labs',
      description:
        'Katalog eksperimen rekayasa AI terapan mencakup Hybrid RAG, guardrail Agent Harness, LLM Evals, dan optimasi token.',
    },
    workbench: {
      title: 'Interactive AI Workbench — Simulator RAG, Agent Harness & Eval | Zavgrid Labs',
      description:
        'Workbench interaktif di browser untuk menginspeksi chunking & hybrid RRF RAG, mensimulasikan loop agent harness, dan menguji gerbang rilis LLM.',
    },
    notes: {
      title: 'Catatan Teknis Lab — Zavgrid Labs',
      description:
        'Catatan lapangan ringkas seputar retrieval engineering, agent harness, prompt caching, dan golden evaluation dataset.',
    },
    about: {
      title: 'Profil AI Engineer & Kolaborasi — Zavgrid Labs',
      description:
        'Applied AI Engineer berfokus pada sistem RAG, harness LLM deterministik, pipeline evaluasi, dan integrasi full-stack TypeScript/Python. Tersedia untuk proyek Upwork dan peran AI Engineer.',
    },
  },
  tracks: {
    rag: {
      label: 'RAG & Retrieval',
      short: 'RAG',
      description:
        'Chunking sadar-struktur, fusi Hybrid BM25 + dense vector RRF, cross-encoder reranking, dan sitasi terverifikasi.',
    },
    harness: {
      label: 'Agent Harness',
      short: 'HARNESS',
      description:
        'Kontrak tool bertipe, batas langkah & token ketat, pemulihan error deterministik, dan log trace replay.',
    },
    evals: {
      label: 'LLM Evaluation',
      short: 'EVALS',
      description:
        'Dataset uji emas JSONL, grader kode deterministik, rubrik LLM-as-Judge terkalibrasi, dan gerbang regresi CI.',
    },
    'llm-ops': {
      label: 'LLM Ops & Routing',
      short: 'LLM OPS',
      description:
        'Ledger kompaksi konteks, rekayasa prefix prompt cache, batas latensi, dan routing biaya model bertingkat.',
    },
  },
  statuses: {
    interactive: 'Demo Interaktif',
    benchmark: 'Terukur',
    architecture: 'Spesifikasi Arsitektur',
  },
  dataSources: {
    measured: {
      badge: 'TERUKUR REAL',
      note: 'Dihasilkan dari eksekusi model sungguhan & golden evaluation dataset terversi.',
    },
    simulated: {
      badge: 'SIMULASI',
      note: 'Target arsitektur & baseline simulator — dijadwalkan untuk run R&D nyata di docs/REAL_DATA_RD_PLAN.md.',
    },
  },
  home: {
    eyebrow: 'ZAVGRID LABS · REKAYASA AI TERAPAN & R&D',
    headlineLine1: 'Rekayasa AI Terapan.',
    headlineLine2: 'Terukur Secara Terbuka.',
    subheadline:
      'Ruang eksperimen sekaligus portofolio teknis berfokus pada sistem RAG, agent harness deterministik, dan pipeline evaluasi LLM — lengkap dengan trace, trade-off arsitektur, dan metrik terukur.',
    primaryCta: 'Jelajahi Eksperimen',
    secondaryCta: 'Buka Workbench',
    availabilityLabel: 'Tersedia untuk peran AI Engineer & proyek Upwork',
    tracksHeading: 'Jalur Riset & Rekayasa',
    tracksSubheading:
      'Setiap eksperimen dirancang dengan batasan produksi nyata: akurasi, latensi p95, biaya terprediksi, dan penanganan kegagalan deterministik.',
    featuredHeading: 'Eksperimen Unggulan Lab',
    featuredSubheading:
      'Dokumentasi arsitektur lengkap dengan tabel benchmark, trace eksekusi, dan pertimbangan teknis.',
    viewAllExperiments: 'Lihat semua eksperimen',
    standardsEyebrow: 'DISIPLIN REKAYASA',
    standardsHeading: 'Melampaui sekadar wrapper prompt',
    standards: [
      {
        code: '01 / EVAL-FIRST',
        title: 'Terukur Sebelum Rilis',
        detail:
          'Setiap perubahan pipeline diuji terhadap kasus emas terversi yang memantau faithfulness, validitas skema, latensi p95, dan biaya per 1k request.',
      },
      {
        code: '02 / HARNESS-GUARDED',
        title: 'Batas Deterministik',
        detail:
          'Validasi JSON Schema / Zod ketat, batas langkah, timeout tool, dan kebijakan retry terstruktur menjaga model tetap aman di produksi.',
      },
      {
        code: '03 / COST-AWARE',
        title: 'Ekonomi Token & Cache',
        detail:
          'Disiplin prefix prompt cache, ledger kompaksi konteks, dan routing model bertingkat menjaga fitur AI tetap hemat saat diskalakan.',
      },
      {
        code: '04 / FULL-STACK',
        title: 'Siap Integrasi Produksi',
        detail:
          'Antarmuka TypeScript/Python yang bersih dan siap masuk langsung ke aplikasi web, API, webhook, dan pipeline CI/CD nyata.',
      },
    ],
    ctaBannerEyebrow: 'KOLABORASI & REKRUTMEN',
    ctaBannerTitle: 'Butuh sistem RAG yang andal, agent harness, atau pipeline eval LLM?',
    ctaBannerBody:
      'Tersedia untuk proyek Upwork terfokus (prototipe arsitektur hingga integrasi produksi) maupun posisi Applied AI / Full-Stack AI Engineer.',
    ctaBannerPrimary: 'Lihat Profil Engineer',
    ctaBannerSecondary: 'Coba Workbench Interaktif',
  },
  experimentsPage: {
    eyebrow: 'KATALOG EKSPERIMEN',
    title: 'Eksperimen & Benchmark AI',
    subtitle:
      'Studi kasus teknis terstruktur meliputi presisi retrieval, keandalan harness, gerbang evaluasi, dan optimasi token.',
    allTracks: 'Semua Jalur',
    searchPlaceholder: 'Filter kata kunci, stack, atau ID (mis. BM25, Zod, EXP-001)...',
    emptyState: 'Tidak ada eksperimen yang cocok dengan filter tersebut.',
    openCaseStudy: 'Baca Studi Kasus',
    openWorkbench: 'Workbench',
    backToAll: 'Semua Eksperimen',
    problemHeading: 'Rumusan Masalah',
    constraintsHeading: 'Batasan Produksi',
    architectureHeading: 'Arsitektur Sistem',
    tradeoffsHeading: 'Keputusan Teknis & Trade-off',
    benchmarksHeading: 'Perbandingan Benchmark',
    traceHeading: 'Trace Eksekusi & Kontrak',
    lessonsHeading: 'Pelajaran Rekayasa Utama',
    nextIterationHeading: 'Iterasi Berikutnya',
    tryInWorkbench: 'Buka di Workbench Interaktif',
    discussSimilar: 'Diskusikan Sistem Serupa',
    tableHeaders: {
      decision: 'Desain Terpilih',
      alternative: 'Alternatif Dipertimbangkan',
      rationale: 'Alasan Teknis',
      variant: 'Varian Pipeline',
      p95: 'Latensi p95',
      cost: 'Biaya / 1k',
      verdict: 'Status',
    },
  },
  workbenchPage: {
    eyebrow: 'WORKBENCH INTERAKTIF',
    title: 'Simulator Rekayasa AI di Browser',
    subtitle:
      'Inspeksi batas chunk & skor RRF hybrid, jalankan langkah state machine agent harness, dan atur ambang gerbang rilis LLM secara langsung.',
    localNote:
      'Berjalan 100% deterministik di browser tanpa API key — dirancang untuk mendemonstrasikan mekanisme nyata di balik setiap eksperimen lab.',
  },
  notesPage: {
    eyebrow: 'CATATAN LAPANGAN',
    title: 'Catatan Lab & Pola Arsitektur',
    subtitle:
      'Catatan ringkas dan praktikal hasil membangun serta mengevaluasi pipeline RAG, agent harness, dan sistem LLM.',
    takeawaysHeading: 'Poin Utama',
  },
  aboutPage: {
    eyebrow: 'PROFIL APPLIED AI ENGINEER',
    title: 'Merekayasa Sistem AI Andal dari Prototipe hingga Produksi',
    subtitle:
      'Menghubungkan kemampuan LLM modern dengan rekayasa perangkat lunak yang disiplin — retrieval terstruktur, harness teruji, gerbang evaluasi jelas, dan integrasi full-stack.',
    roleBadge: 'Terbuka untuk Kontrak Upwork & Posisi Applied AI Engineer',
    bioParagraphs: [
      'Zavgrid Labs adalah ruang R&D publik sekaligus portofolio rekayasa AI saya di bawah ekosistem Zavgrid Software & Integration. Alih-alih sekadar daftar istilah, setiap kapabilitas didukung arsitektur terdokumentasi, perbandingan benchmark, dan simulator interaktif.',
      'Fokus kerja saya berada di lapisan rekayasa di sekitar foundation model: pipeline hybrid retrieval yang bebas halusinasi, harness tool-calling deterministik yang pulih rapi dari error, serta suite evaluasi cepat yang mencegah regresi di CI.',
    ],
    stackHeading: 'Stack Teknis Utama',
    stackGroups: [
      {
        category: 'Sistem LLM & Agen',
        items: ['OpenAI / Anthropic / Gemini API', 'Structured Output & Tool Calling', 'Harness State-Machine Deterministik', 'Kompaksi Konteks & Prompt Caching'],
      },
      {
        category: 'Retrieval & Pengetahuan (RAG)',
        items: ['PostgreSQL + pgvector', 'Hybrid BM25 + Dense RRF', 'Cross-Encoder Reranking', 'Chunking Sadar-Struktur & Sitasi'],
      },
      {
        category: 'Evaluasi & Observabilitas',
        items: ['Suite Golden Eval JSONL', 'Grader Skema Deterministik', 'Rubrik LLM-as-Judge', 'Telemetri Latensi & Biaya Token'],
      },
      {
        category: 'Full-Stack & Cloud Delivery',
        items: ['TypeScript & Node.js', 'Python (FastAPI / Skrip Eval)', 'Astro, React & Tailwind CSS', 'Cloudflare Workers / Pages & CI/CD'],
      },
    ],
    engagementHeading: 'Bentuk Kolaborasi',
    engagements: [
      {
        title: 'Pengembangan Sistem RAG & Knowledge',
        scope: 'Kontrak Upwork / Milestone · 2–4 minggu',
        deliverables: 'Ingestion dokumen, pipeline hybrid retrieval + rerank, UI verifikasi sitasi, dan laporan benchmark 30+ kasus uji.',
      },
      {
        title: 'Agent Harness & Otomasi Alur Kerja',
        scope: 'Kontrak Upwork / Retainer · 2–6 minggu',
        deliverables: 'Kontrak tool bertipe, execution harness terbatas, integrasi API/webhook, kebijakan recovery error, dan log trace.',
      },
      {
        title: 'Peran Applied AI / Full-Stack AI Engineer',
        scope: 'Tim Engineering Full-Time / Remote',
        deliverables: 'Kepemilikan fitur AI end-to-end — mulai dari arsitektur retrieval/eval hingga pengiriman frontend & backend produksi.',
      },
    ],
    contactHeading: 'Kanal Langsung',
    contactSubheading:
      'Kirimkan kebutuhan sistem, deskripsi peran, atau brief Upwork Anda — saya merespons dengan pertanyaan arsitektur konkret dan opsi timeline.',
    copyEmail: 'Salin email',
    copiedEmail: 'Tersalin',
    ecosystemNote:
      'Mencari layanan website bisnis UMKM, aplikasi operasional, atau integrasi sistem perusahaan? Kunjungi Zavgrid Software & Integration di studio.zavgrid.com.',
  },
  footer: {
    navHeading: 'Lab',
    tracksHeading: 'Jalur Riset',
    connectHeading: 'Terhubung',
    studioLinkLabel: 'Zavgrid Studio',
  },
};

export function getCopy(locale: Locale): LabsUiCopy {
  return locale === 'id' ? ID_COPY : EN_COPY;
}
