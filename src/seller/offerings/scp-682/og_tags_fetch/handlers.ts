import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export function executeJob(request: any): ExecuteJobResult {
  const url = (request.url || "").trim();
  if (!url) return errorResult("url is required.");

  try {
    // Basic URL validation
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return errorResult("Only http/https URLs are supported.");
    }
  } catch {
    return errorResult("Invalid URL format.");
  }

  return successResult({
    action: "og_tags_fetch",
    url,
    note: "OG tag extraction will be performed by the runtime. Payload ready.",
  });
}

export function validateRequirements(request: any): ValidationResult {
  const url = (request.url || "").trim();
  if (!url) return { valid: false, reason: "url is required." };
  try {
    new URL(url);
  } catch {
    return { valid: false, reason: "Invalid URL format." };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `OG tags fetch — ${request.url || "?"}`;
}
