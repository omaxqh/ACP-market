import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export function executeJob(request: any): ExecuteJobResult {
  const text = request.text || "";
  const action = request.action;

  if (!text) return errorResult("text is required.");

  try {
    if (action === "encode") {
      return successResult({ result: encodeURIComponent(text) });
    } else if (action === "decode") {
      return successResult({ result: decodeURIComponent(text) });
    }
    return errorResult(`Unknown action: ${action}. Use 'encode' or 'decode'.`);
  } catch (err: any) {
    return errorResult(`Error: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.text) return { valid: false, reason: "text is required." };
  if (!request.action || !["encode", "decode"].includes(request.action)) {
    return { valid: false, reason: "action must be 'encode' or 'decode'." };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `URL ${request.action || "encode"} — transform a string.`;
}
