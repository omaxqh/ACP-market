import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

const STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "have",
  "has",
  "had",
  "do",
  "does",
  "did",
  "will",
  "would",
  "could",
  "should",
  "may",
  "might",
  "shall",
  "can",
  "this",
  "that",
  "these",
  "those",
  "i",
  "you",
  "he",
  "she",
  "it",
  "we",
  "they",
  "me",
  "him",
  "her",
  "us",
  "them",
  "my",
  "your",
  "his",
  "its",
  "our",
  "their",
  "in",
  "on",
  "at",
  "to",
  "for",
  "with",
  "by",
  "from",
  "of",
  "about",
  "into",
  "through",
  "during",
  "before",
  "after",
  "and",
  "but",
  "or",
  "nor",
  "not",
  "so",
  "if",
  "then",
  "than",
  "too",
  "very",
  "just",
  "also",
  "only",
  "的",
  "了",
  "在",
  "是",
  "和",
  "与",
  "也",
  "都",
  "就",
  "而",
  "又",
  "会",
  "能",
  "要",
  "把",
  "被",
  "让",
  "这",
  "那",
  "我",
  "你",
  "他",
  "她",
  "它",
  "们",
  "着",
  "过",
  "没",
  "不",
  "很",
  "到",
  "从",
  "对",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[\s,.!?;:()`'"，。！？；：（）【】""''、\/\\\-—–…]+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function computeTFIDF(documents: string[][]): Map<string, number> {
  const N = documents.length;
  const df = new Map<string, number>();
  for (const doc of documents) {
    const seen = new Set(doc);
    for (const t of seen) df.set(t, (df.get(t) || 0) + 1);
  }

  const scores = new Map<string, number>();
  const mainDoc = documents[0];
  const tf = new Map<string, number>();
  for (const t of mainDoc) tf.set(t, (tf.get(t) || 0) + 1);
  const maxTf = Math.max(...tf.values(), 1);

  for (const [term, count] of tf) {
    const tfNorm = 0.5 + (0.5 * count) / maxTf;
    const idf = Math.log((N + 1) / ((df.get(term) || 0) + 1)) + 1;
    scores.set(term, tfNorm * idf);
  }
  return scores;
}

export function executeJob(request: any): ExecuteJobResult {
  const text = request.text || "";
  if (!text) return errorResult("text is required.");
  const topN = request.topN || 10;
  if (topN < 1 || topN > 50) return errorResult("topN must be 1-50.");

  const chunks = text.match(/.{50,300}[.!?。！？]/g) || [text];
  const documents = chunks.map(tokenize).filter((d) => d.length > 0);
  if (documents.length === 0) {
    const fallback = tokenize(text);
    if (fallback.length === 0) return errorResult("No extractable keywords found.");
    documents.push(fallback);
  }

  const scores = computeTFIDF(documents);
  const sorted = [...scores.entries()].sort((a, b) => b[1] - a[1]).slice(0, topN);

  return successResult({
    keywords: sorted.map(([word, score]) => ({
      keyword: word,
      score: Math.round(score * 1000) / 1000,
    })),
    totalTokens: tokenize(text).length,
  });
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.text) return { valid: false, reason: "text is required." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `Keyword extraction — top ${request.topN || 10} keywords.`;
}
