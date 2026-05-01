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
  "this",
  "that",
  "these",
  "those",
  "in",
  "on",
  "at",
  "to",
  "for",
  "with",
  "by",
  "from",
  "of",
  "and",
  "but",
  "or",
  "not",
  "it",
  "its",
  "as",
  "was",
]);

function splitSentences(text: string): string[] {
  return text.split(/(?<=[.!?。！？])\s+/).filter((s) => s.trim().length > 10);
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s\u4e00-\u9fff]/g, "")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function sentenceScores(sentences: string[]): Map<number, number> {
  const wordFreq = new Map<string, number>();
  const sentenceTokens: string[][] = [];
  for (const s of sentences) {
    const tokens = tokenize(s);
    sentenceTokens.push(tokens);
    for (const t of tokens) wordFreq.set(t, (wordFreq.get(t) || 0) + 1);
  }
  const maxFreq = Math.max(...wordFreq.values(), 1);
  for (const [w, c] of wordFreq) wordFreq.set(w, c / maxFreq);

  const scores = new Map<number, number>();
  for (let i = 0; i < sentences.length; i++) {
    let s = 0;
    for (const t of sentenceTokens[i]) s += wordFreq.get(t) || 0;
    const len = sentenceTokens[i].length || 1;
    scores.set(i, s / len);
  }
  return scores;
}

export function executeJob(request: any): ExecuteJobResult {
  const text = request.text || "";
  if (!text) return errorResult("text is required.");
  const maxSentences = Math.min(Math.max(request.maxSentences || 3, 1), 10);

  const sentences = splitSentences(text);
  if (sentences.length <= maxSentences) {
    return successResult({
      summary: text,
      sentenceCount: sentences.length,
      originalLength: text.length,
    });
  }

  const scores = sentenceScores(sentences);
  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  const topIndices = ranked
    .slice(0, maxSentences)
    .map(([i]) => i)
    .sort((a, b) => a - b);
  const summary = topIndices.map((i) => sentences[i]).join(" ");

  return successResult({
    summary,
    sentenceCount: topIndices.length,
    originalLength: text.length,
    compressionRatio: Math.round((1 - summary.length / text.length) * 100) / 100,
  });
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.text) return { valid: false, reason: "text is required." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  const len = (request.text || "").length;
  return `Text summarization — ${len} chars → concise summary.`;
}
