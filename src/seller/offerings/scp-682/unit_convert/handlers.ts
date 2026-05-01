import { callLLM } from "../_shared/llm-client.js";
import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const from = request.from || "";
  const to = request.to || "";

  if (!from) return errorResult("from (value + unit) is required.");

  const toSection = to ? `Convert to: ${to}` : "";

  const prompt = `You are a precise unit conversion engine.

${toSection}
Input: ${from}

Return ONLY a JSON object with these keys:
- "original": string (the input as given)
- "results": array of objects with "unit" (string) and "value" (number, up to 6 decimals), or just one entry if 'to' was specified
- "category": string (length/weight/temperature/volume/area/speed/time/digital/etc.)

If 'to' was specified and the conversion is valid, return exactly one result. Otherwise return the top 3-5 most common conversions from the input unit.

Example for "5 kilometers":
{"original":"5 kilometers","results":[{"unit":"miles","value":3.106856},{"unit":"meters","value":5000},{"unit":"feet","value":16404.2}],"category":"length"}

Example for "350F":
{"original":"350F","results":[{"unit":"Celsius","value":176.666667},{"unit":"Kelvin","value":449.816667}],"category":"temperature"}

Return ONLY raw JSON, no markdown, no explanation.`;

  try {
    const response = await callLLM(prompt, {
      temperature: 0,
      maxTokens: 600,
    });

    let cleaned = response.trim();
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");

    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return errorResult("Conversion failed — could not parse result.");
    const result = JSON.parse(jsonMatch[0]);

    return successResult(result);
  } catch (err: any) {
    return errorResult(`Conversion failed: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.from) return { valid: false, reason: "from (value + unit) is required." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `Unit converter — convert "${request.from}".`;
}
