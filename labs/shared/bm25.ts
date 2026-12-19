export interface Bm25Document {
  id: string;
  text: string;
}

export interface Bm25Hit {
  id: string;
  score: number;
}

const STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as',
  'and', 'or', 'not', 'but', 'if', 'it', 'its', 'this', 'that', 'these',
  'those', 'do', 'does', 'did', 'can', 'could', 'should', 'would', 'will',
  'how', 'what', 'when', 'where', 'why', 'which', 'who', 'we', 'you', 'our',
]);

/**
 * Technical tokenizer that preserves exact identifiers (e.g. err_webhook_422,
 * invoice.paid, x-zavgrid-signature) while also indexing sub-parts for recall.
 */
export function tokenizeTechnical(text: string): string[] {
  const rawTokens = text
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^[._-]+|[._-]+$/g, ''))
    .filter((t) => t.length > 1);

  const tokens: string[] = [];
  for (const tok of rawTokens) {
    if (STOPWORDS.has(tok)) continue;
    tokens.push(tok);

    if (/[._-]/.test(tok)) {
      const parts = tok.split(/[._-]+/).filter((p) => p.length > 1 && !STOPWORDS.has(p));
      if (parts.length > 1) {
        for (const p of parts) {
          tokens.push(p);
        }
      }
    }
  }
  return tokens;
}

export class OkapiBm25Index {
  private readonly k1: number;
  private readonly b: number;
  private readonly docIds: string[] = [];
  private readonly docLengths: number[] = [];
  private readonly avgDocLength: number;
  private readonly postings = new Map<string, Array<{ docIdx: number; tf: number }>>();
  private readonly idf = new Map<string, number>();

  constructor(documents: Bm25Document[], options?: { k1?: number; b?: number }) {
    this.k1 = options?.k1 ?? 1.2;
    this.b = options?.b ?? 0.75;

    let totalLen = 0;
    const df = new Map<string, number>();

    documents.forEach((doc, docIdx) => {
      this.docIds.push(doc.id);
      const tokens = tokenizeTechnical(doc.text);
      this.docLengths.push(tokens.length);
      totalLen += tokens.length;

      const tfMap = new Map<string, number>();
      for (const tok of tokens) {
        tfMap.set(tok, (tfMap.get(tok) ?? 0) + 1);
      }

      for (const [term, tf] of tfMap.entries()) {
        df.set(term, (df.get(term) ?? 0) + 1);
        const list = this.postings.get(term);
        if (list) {
          list.push({ docIdx, tf });
        } else {
          this.postings.set(term, [{ docIdx, tf }]);
        }
      }
    });

    const N = documents.length;
    this.avgDocLength = N > 0 ? totalLen / N : 1;

    for (const [term, docFreq] of df.entries()) {
      // Standard Lucene/Robertson-Sparck Jones BM25 IDF with +1 floor
      const score = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      this.idf.set(term, score);
    }
  }

  search(query: string, topK = 20): Bm25Hit[] {
    const queryTerms = tokenizeTechnical(query);
    if (queryTerms.length === 0) return [];

    const scores = new Float64Array(this.docIds.length);
    const seenQueryTerms = new Set(queryTerms);

    for (const term of seenQueryTerms) {
      const termIdf = this.idf.get(term);
      if (termIdf === undefined) continue;
      const postingList = this.postings.get(term);
      if (!postingList) continue;

      for (const { docIdx, tf } of postingList) {
        const dl = this.docLengths[docIdx];
        const denom = tf + this.k1 * (1 - this.b + this.b * (dl / this.avgDocLength));
        scores[docIdx] += termIdf * ((tf * (this.k1 + 1)) / denom);
      }
    }

    const hits: Bm25Hit[] = [];
    for (let i = 0; i < scores.length; i += 1) {
      if (scores[i] > 0) {
        hits.push({ id: this.docIds[i], score: scores[i] });
      }
    }

    hits.sort((a, b) => b.score - a.score);
    return hits.slice(0, topK);
  }
}

export function reciprocalRankFusion(
  rankedLists: string[][],
  k = 60
): Array<{ id: string; score: number }> {
  const fused = new Map<string, number>();

  for (const list of rankedLists) {
    list.forEach((id, index) => {
      const rank = index + 1;
      fused.set(id, (fused.get(id) ?? 0) + 1 / (k + rank));
    });
  }

  return Array.from(fused.entries())
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score);
}
