import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export function executeJob(request: any): ExecuteJobResult {
  const country_code = (request.country_code || "").toLowerCase().trim();
  if (!country_code) return errorResult("country_code is required.");

  // Trending data is fetched via Twitter/X API at runtime.
  return successResult({
    action: "twitter_trending",
    country_code,
    note: "Twitter/X API integration required on runtime side. Payload ready for dispatch.",
  });
}

export function validateRequirements(request: any): ValidationResult {
  const cc = (request.country_code || "").trim();
  if (!cc) return { valid: false, reason: "country_code is required." };
  if (cc.length !== 2)
    return { valid: false, reason: "country_code must be ISO 3166-1 alpha-2 (2 letters)." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `Twitter trending — ${request.country_code || "?"}`;
}
