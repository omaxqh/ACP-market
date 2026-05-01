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
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return errorResult("Only http/https URLs are supported.");
    }
  } catch {
    return errorResult("Invalid URL format.");
  }

  return successResult({
    action: "twitter_card_preview",
    url,
    note: "Twitter Card preview will be rendered by the runtime using og_tags_fetch. Payload ready.",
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
  return `Twitter Card preview — ${request.url || "?"}`;
}
