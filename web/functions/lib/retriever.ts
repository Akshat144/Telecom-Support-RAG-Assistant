import knowledge from '../data/knowledge.json';

export interface KnowledgeDoc {
  id: string;
  source: 'faq' | 'ticket' | 'guide';
  title: string;
  content: string;
  category?: string;
  ticket_id?: string;
  page?: number;
  chunk_index?: number;
}

interface KnowledgeBundle {
  faq: KnowledgeDoc[];
  tickets: KnowledgeDoc[];
  guides: KnowledgeDoc[];
}

const bundle = knowledge as KnowledgeBundle;

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'but', 'by', 'can', 'do', 'does',
  'for', 'from', 'get', 'had', 'has', 'have', 'how', 'i', 'if', 'in', 'into',
  'is', 'it', 'its', 'just', 'keep', 'me', 'my', 'not', 'of', 'on', 'or',
  'our', 'out', 'should', 'so', 'some', 'than', 'that', 'the', 'their', 'then',
  'there', 'this', 'to', 'too', 'was', 'we', 'were', 'what', 'when', 'where',
  'which', 'who', 'why', 'will', 'with', 'would', 'you', 'your',
]);

function normalizeToken(token: string): string {
  if (token.length > 4 && token.endsWith('ing')) return token.slice(0, -3);
  if (token.length > 3 && token.endsWith('ed')) return token.slice(0, -2);
  if (token.length > 4 && token.endsWith('es')) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) {
    return token.slice(0, -1);
  }
  return token;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t))
    .map(normalizeToken);
}

/**
 * Lightweight BM25 ranking over a small document collection.
 * Mirrors the per-collection top-k retrieval from retriever.py without
 * requiring a persistent vector database or Python runtime at the edge.
 */
function bm25TopK(docs: KnowledgeDoc[], queryTokens: string[], k: number): KnowledgeDoc[] {
  if (docs.length === 0 || k <= 0) return [];
  if (queryTokens.length === 0) return docs.slice(0, k);

  const k1 = 1.5;
  const b = 0.75;

  const docTokenLists = docs.map((d) => tokenize(`${d.title} ${d.category ?? ''} ${d.content}`));
  const avgDocLen =
    docTokenLists.reduce((sum, tokens) => sum + tokens.length, 0) / docs.length || 1;

  const docFreq = new Map<string, number>();
  for (const tokens of docTokenLists) {
    const unique = new Set(tokens);
    for (const token of unique) {
      docFreq.set(token, (docFreq.get(token) ?? 0) + 1);
    }
  }

  const scored = docs.map((doc, idx) => {
    const tokens = docTokenLists[idx];
    const docLen = tokens.length;
    const tfMap = new Map<string, number>();
    for (const token of tokens) {
      tfMap.set(token, (tfMap.get(token) ?? 0) + 1);
    }

    let score = 0;
    for (const qt of queryTokens) {
      const tf = tfMap.get(qt) ?? 0;
      if (tf === 0) continue;
      const df = docFreq.get(qt) ?? 0;
      const idf = Math.log((docs.length - df + 0.5) / (df + 0.5) + 1);
      const denom = tf + k1 * (1 - b + (b * docLen) / avgDocLen);
      score += idf * ((tf * (k1 + 1)) / denom);
    }

    return { doc, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, k).map((item) => item.doc);
}

export function retrieveContext(
  query: string,
  kFaq = 3,
  kTickets = 3,
  kGuides = 3
): KnowledgeDoc[] {
  const queryTokens = tokenize(query);
  return [
    ...bm25TopK(bundle.faq, queryTokens, kFaq),
    ...bm25TopK(bundle.tickets, queryTokens, kTickets),
    ...bm25TopK(bundle.guides, queryTokens, kGuides),
  ];
}

export function formatDocs(docs: KnowledgeDoc[]): string {
  return docs
    .map((doc) => `[${doc.source.toUpperCase()}]\n${doc.content}`)
    .join('\n\n---\n\n');
}
