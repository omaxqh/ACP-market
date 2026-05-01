import { callLLM } from "../_shared/llm-client.js";
import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const brand = request.brand || "";
  const description = request.description || "";
  const tone = request.tone || "professional";
  const count = Math.min(request.count || 8, 20);

  if (!brand || !description) {
    return errorResult("brand and description are required.");
  }

  const prompt = `You are a professional brand copywriter.

Generate ${count} unique slogan/tagline options for the following brand. Each slogan should be punchy, memorable, and communicate the core value proposition.

Brand: ${brand}
Description: ${description}
Tone: ${tone}

Return ONLY a JSON array of strings, one slogan per element. Example: ["Slogan one.", "Slogan two."]

Do NOT include any other text, explanation, or markdown.`;

  try {
    const response = await callLLM(prompt, {
      temperature: 0.8,
      maxTokens: 1000,
    });

    // Parse the response, stripping potential markdown fences
    let cleaned = response.trim();
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
    const slogans = JSON.parse(cleaned);

    if (Array.isArray(slogans) && slogans.length > 0) {
      return successResult({ brand, tone, slogans });
    }
    return errorResult("Failed to generate valid slogans.");
  } catch (err: any) {
    return errorResult(`Generation failed: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.brand) return { valid: false, reason: "brand is required." };
  if (!request.description) return { valid: false, reason: "description is required." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `Slogan generator — generate slogans for "${request.brand}".`;
}
