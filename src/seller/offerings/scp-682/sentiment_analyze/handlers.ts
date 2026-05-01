import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

const POSITIVE_WORDS = new Set([
  "good",
  "great",
  "excellent",
  "amazing",
  "wonderful",
  "fantastic",
  "love",
  "happy",
  "best",
  "awesome",
  "beautiful",
  "perfect",
  "nice",
  "enjoy",
  "brilliant",
  "superb",
  "outstanding",
  "delightful",
  "pleased",
  "glad",
  "positive",
  "success",
  "win",
  "赞",
  "好",
  "棒",
  "优秀",
  "开心",
  "喜欢",
  "爱",
  "美好",
  "出色",
  "精彩",
  "满意",
  "感谢",
  "幸运",
]);

const NEGATIVE_WORDS = new Set([
  "bad",
  "terrible",
  "awful",
  "horrible",
  "worst",
  "hate",
  "sad",
  "angry",
  "poor",
  "ugly",
  "fail",
  "disappointed",
  "boring",
  "wrong",
  "pain",
  "loss",
  "negative",
  "差",
  "糟",
  "恨",
  "难过",
  "愤怒",
  "失望",
  "讨厌",
  "坏",
  "烂",
  "丑",
  "烦",
  "痛苦",
  "错误",
  "失败",
]);

const NEGATORS = new Set([
  "not",
  "no",
  "never",
  "don't",
  "doesn't",
  "didn't",
  "isn't",
  "aren't",
  "won't",
  "cant",
  "不",
  "没",
  "未",
  "别",
  "非",
]);

export function executeJob(request: any): ExecuteJobResult {
  const text = request.text || "";
  if (!text) return errorResult("text is required.");

  const words = text
    .toLowerCase()
    .split(/[\s,.!?;:，。！？；：、]+/)
    .filter(Boolean);
  let score = 0;

  for (let i = 0; i < words.length; i++) {
    const negated = i > 0 && NEGATORS.has(words[i - 1]);
    if (POSITIVE_WORDS.has(words[i])) {
      score += negated ? -1 : 1;
    } else if (NEGATIVE_WORDS.has(words[i])) {
      score += negated ? 1 : -1;
    }
  }

  const normalized =
    words.length > 0 ? Math.max(-1, Math.min(1, score / Math.sqrt(words.length))) : 0;
  const label = normalized > 0.15 ? "positive" : normalized < -0.15 ? "negative" : "neutral";

  return successResult({
    label,
    score: Math.round(normalized * 1000) / 1000,
    wordCount: words.length,
    sentimentWords: Math.abs(score),
  });
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.text) return { valid: false, reason: "text is required." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `Sentiment analysis for ${String(request.text || "").slice(0, 50)}`;
}
