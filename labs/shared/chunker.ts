export interface SourceDocument {
  docId: string;
  title: string;
  content: string;
  wordCount: number;
}

export interface DocumentChunk {
  chunkId: string;
  docId: string;
  section: string;
  text: string;
  wordCount: number;
  estTokens: number;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function extractMarkdownTitle(markdown: string, fallback: string): string {
  const match = markdown.match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : fallback;
}

/**
 * Baseline fixed-size sliding window chunker (ignores Markdown heading boundaries).
 */
export function chunkFixedWindow(
  docs: SourceDocument[],
  windowWords = 200,
  overlapWords = 20
): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];
  const step = Math.max(20, windowWords - overlapWords);
  let seq = 1;

  for (const doc of docs) {
    const cleanText = doc.content.replace(/\s+/g, ' ').trim();
    const words = cleanText.split(' ').filter(Boolean);

    for (let start = 0; start < words.length; start += step) {
      const slice = words.slice(start, start + windowWords);
      if (slice.length === 0) break;
      const text = slice.join(' ');
      chunks.push({
        chunkId: `fix_${String(seq).padStart(3, '0')}`,
        docId: doc.docId,
        section: `${doc.title} (window ${Math.floor(start / step) + 1})`,
        text,
        wordCount: slice.length,
        estTokens: Math.round(slice.length * 1.33),
      });
      seq += 1;
      if (start + windowWords >= words.length) break;
    }
  }

  return chunks;
}

/**
 * Structure-aware Markdown chunker: splits by heading sections, preserves
 * document > heading breadcrumb in every chunk, and applies bounded overlap
 * only when a single section exceeds maxWords.
 */
export function chunkHeadingAware(
  docs: SourceDocument[],
  maxWords = 115,
  overlapWords = 18
): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];
  let seq = 1;

  for (const doc of docs) {
    const lines = doc.content.split(/\r?\n/);
    const sections: Array<{ heading: string; bodyLines: string[] }> = [];
    let currentHeading = doc.title;
    let currentLines: string[] = [];

    for (const line of lines) {
      const h2Match = line.match(/^##\s+(.+)$/);
      const h1Match = line.match(/^#\s+(.+)$/);
      if (h1Match) {
        continue;
      }
      if (h2Match) {
        if (currentLines.join('\n').trim().length > 0) {
          sections.push({ heading: currentHeading, bodyLines: currentLines });
        }
        currentHeading = h2Match[1].trim();
        currentLines = [];
      } else {
        currentLines.push(line);
      }
    }
    if (currentLines.join('\n').trim().length > 0) {
      sections.push({ heading: currentHeading, bodyLines: currentLines });
    }

    const step = Math.max(20, maxWords - overlapWords);

    for (const sec of sections) {
      const bodyText = sec.bodyLines.join('\n').trim();
      const words = bodyText.split(/\s+/).filter(Boolean);
      const breadcrumb = `${doc.title} > ${sec.heading}`;

      if (words.length <= maxWords) {
        const text = `[${breadcrumb}]\n${bodyText}`;
        const wc = countWords(text);
        chunks.push({
          chunkId: `chk_${String(seq).padStart(3, '0')}`,
          docId: doc.docId,
          section: breadcrumb,
          text,
          wordCount: wc,
          estTokens: Math.round(wc * 1.33),
        });
        seq += 1;
      } else {
        for (let start = 0; start < words.length; start += step) {
          const slice = words.slice(start, start + maxWords);
          if (slice.length === 0) break;
          const text = `[${breadcrumb}]\n${slice.join(' ')}`;
          const wc = countWords(text);
          chunks.push({
            chunkId: `chk_${String(seq).padStart(3, '0')}`,
            docId: doc.docId,
            section: breadcrumb,
            text,
            wordCount: wc,
            estTokens: Math.round(wc * 1.33),
          });
          seq += 1;
          if (start + maxWords >= words.length) break;
        }
      }
    }
  }

  return chunks;
}
