import { callLLM } from "../_shared/llm-client.js";
import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

const WORD_LIMITS: Record<string, number> = {
  flash: 250,
  short: 600,
  medium: 1800,
};

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const prompt = request.prompt || "";
  const genre = request.genre || "general";
  const length = request.length || "short";
  const tone = request.tone || "conversational";
  const characters = request.characters || [];

  if (!prompt) return errorResult("prompt is required.");

  const wordLimit = WORD_LIMITS[length] || 600;
  const charStr =
    characters.length > 0 ? `\nIncorporate these characters: ${characters.join(", ")}` : "";

  const systemPrompt = `You are a creative fiction writer. Write a ${genre} story in a ${tone} tone.
Aim for about ${wordLimit} words.${charStr}

Important: Return the story as a JSON object with keys: "title" (string) and "content" (string, the full story).
Do NOT wrap in markdown code blocks. Return raw JSON only.`;

  try {
    const response = await callLLM(systemPrompt + "\n\nPremise: " + prompt, {
      temperature: 0.9,
      maxTokens: 4096,
    });

    // Try to parse response as JSON
    let cleaned = response.trim();
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");

    let story: { title: string; content: string };
    try {
      story = JSON.parse(cleaned);
    } catch {
      // If JSON parse fails, use entire response as content
      story = { title: "Untitled", content: cleaned };
    }

    return successResult({
      genre,
      length,
      tone,
      word_count: story.content.split(/\s+/).length,
      title: story.title || "Untitled",
      story: story.content,
    });
  } catch (err: any) {
    return errorResult(`Generation failed: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.prompt) return { valid: false, reason: "prompt is required." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  const genre = request.genre || "general";
  const length = request.length || "short";
  return `Story generator — write a ${length} ${genre} story.`;
}
