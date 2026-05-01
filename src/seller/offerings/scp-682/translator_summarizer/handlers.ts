import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";
import { callLLMWithRetry } from "../_shared/llm-client.js";

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

const SYSTEM_PROMPTS: Record<string, string> = {
  translate_zh:
    "You are a professional EN→ZH translator. Translate the following text into native Chinese. Maintain original tone and style. Output ONLY the translation, no explanations.",
  translate_en:
    "You are a professional ZH→EN translator. Translate the following text into natural English. Maintain original tone and style. Output ONLY the translation, no explanations.",
  summarize:
    "You are a concise summarizer. Summarize the following content in 3-5 bullet points. Each bullet max 2 lines. Focus on key facts, decisions, and actionable items. Output in the same language as the input content.",
  summarize_detailed:
    "You are a structured summarizer. Produce:\n- **Core Summary** (3-4 sentences)\n- **Key Points** (5-8 bullet items)\n- **Action Items** (if any)\n- **Questions / Gaps** (unresolved items)\nOutput in the same language as the input content.",
};

async function processSingle(content: string, task: string): Promise<string> {
  const systemPrompt = SYSTEM_PROMPTS[task] || SYSTEM_PROMPTS["summarize"];
  const userPrompt = `## Input\n${content}\n\n## Task\n${task.toUpperCase()}\n\nPlease process as instructed. Output only the result.`;

  const result = await callLLMWithRetry({
    model: "deepseek-v4-flash",
    systemPrompt,
    userPrompt,
    maxTokens: 4000,
    temperature: 0.3,
  });
  return result;
}

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const content = request.content || request.requirement?.content || "";
  const task = request.task || request.requirement?.task || "summarize";
  const batch = request.batch || request.requirement?.batch;

  // Batch mode
  if (batch && Array.isArray(batch) && batch.length > 0) {
    const results = [];
    for (const item of batch) {
      if (!item.content || item.content.trim().length < 5) {
        results.push({ status: "error", reason: "content too short" });
        continue;
      }
      try {
        const text = await processSingle(item.content, item.task || "summarize");
        results.push({ status: "success", output: text });
      } catch (err: any) {
        results.push({ status: "error", reason: err.message });
      }
    }
    return successResult({ batch_count: batch.length, results });
  }

  // Single mode
  if (!content || content.trim().length < 5) {
    return errorResult("content is required (min 5 characters)");
  }

  try {
    const output = await processSingle(content, task);
    return successResult({ task, output_length: output.length, output });
  } catch (err: any) {
    // Fallback model
    try {
      const fallback = await callLLMWithRetry({
        model: "kimi-k2.6",
        systemPrompt: "Process the following text according to the task. Be concise.",
        userPrompt: `Task: ${task}\n\nContent:\n${content.slice(0, 5000)}`,
        maxTokens: 3000,
        temperature: 0.3,
      });
      return successResult({ task, output_length: fallback.length, output: fallback });
    } catch (err2: any) {
      return errorResult(`Processing failed: ${err2.message}`);
    }
  }
}

export function validateRequirements(request: any): ValidationResult {
  const content = request.content || request.requirement?.content;
  const batch = request.batch || request.requirement?.batch;
  if (
    (!content || typeof content !== "string" || content.trim().length < 5) &&
    (!batch || !Array.isArray(batch) || batch.length === 0)
  ) {
    return { valid: false, reason: "content or batch required (content min 5 chars)." };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  const task = request.task || request.requirement?.task || "summarize";
  const contentLen = (request.content || request.requirement?.content || "").length;
  const batch = request.batch || request.requirement?.batch;
  if (batch && Array.isArray(batch)) {
    return `Translator/Summarizer: Batch of ${batch.length} items.`;
  }
  return `Translation/Summarization: ${task.toUpperCase()}, ${contentLen} chars.`;
}
