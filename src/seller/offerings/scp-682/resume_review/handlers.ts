import { callLLM } from "../_shared/llm-client.js";
import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const resume = request.resume || "";
  const targetRole = request.target_role || "";
  const focus = Array.isArray(request.focus) ? request.focus : ["all"];

  if (!resume) return errorResult("resume text is required.");

  const targetSection = targetRole ? `\nTarget role: ${targetRole}` : "";
  const focusSection = !focus.includes("all") ? `\nFocus areas: ${focus.join(", ")}` : "";

  const prompt = `You are a professional career coach and resume reviewer.

Review the following resume carefully.${targetSection}${focusSection}

Provide a structured analysis as a JSON object with exactly these keys:
- "overall_score": number 1-10
- "strengths": array of strings (top 3-5)
- "weaknesses": array of strings (top 3-5)
- "keyword_gaps": array of strings (missing skills/terms relevant to the target role if provided)
- "formatting_issues": array of strings
- "improvements": array of strings (actionable suggestions, priority order)
- "ats_friendliness": boolean (would an ATS parse this well?)
- "summary": string (1-2 sentence overall assessment)

Return ONLY the JSON object, no markdown, no explanation.

RESUME:
---
${resume.slice(0, 8000)}
---`;

  try {
    const response = await callLLM(prompt, {
      temperature: 0.3,
      maxTokens: 2000,
    });

    let cleaned = response.trim();
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");

    // Find JSON object
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return errorResult("Failed to parse analysis output.");

    const analysis = JSON.parse(jsonMatch[0]);
    return successResult({
      target_role: targetRole || "general",
      ...analysis,
    });
  } catch (err: any) {
    return errorResult(`Analysis failed: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.resume || request.resume.trim().length < 50) {
    return { valid: false, reason: "resume text is required (min 50 chars)." };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `Resume review ${request.target_role ? `for ${request.target_role} roles` : ""}.`;
}
