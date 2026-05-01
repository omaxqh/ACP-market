import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export function executeJob(request: any): ExecuteJobResult {
  const text = request.text || "";
  const action = request.action || "encode";

  if (!text) return errorResult("text is required.");

  try {
    if (action === "encode") {
      const encoded = Buffer.from(text, "utf-8").toString("base64");
      return successResult(encoded);
    } else if (action === "decode") {
      const decoded = Buffer.from(text, "base64").toString("utf-8");
      return successResult(decoded);
    }
    return errorResult(`Unknown action: ${action}`);
  } catch (err: any) {
    return errorResult(`Error: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.action || !["encode", "decode"].includes(request.action)) {
    return { valid: false, reason: "Action must be 'encode' or 'decode'." };
  }
  if (!request.text) {
    return { valid: false, reason: "text is required." };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  const action = request.action || "encode";
  return `Base64 ${action} — transform a string.`;
}
