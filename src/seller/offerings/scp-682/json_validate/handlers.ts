import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export function executeJob(request: any): ExecuteJobResult {
  const raw = request.json_string;
  const pretty = request.pretty !== false;

  if (typeof raw !== "string" || raw.trim().length === 0) {
    return errorResult("json_string is required and must be non-empty.");
  }

  try {
    const parsed = JSON.parse(raw);
    const output = pretty ? JSON.stringify(parsed, null, 2) : JSON.stringify(parsed);
    return successResult({
      valid: true,
      formatted: output,
      type: Array.isArray(parsed) ? "array" : typeof parsed,
    });
  } catch (err: any) {
    return successResult({ valid: false, error: err.message });
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.json_string) return { valid: false, reason: "json_string is required." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `JSON validate — ${String(request.json_string || "").slice(0, 30)}...`;
}
