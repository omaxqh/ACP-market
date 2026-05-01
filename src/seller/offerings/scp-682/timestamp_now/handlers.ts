import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

export function executeJob(request: any): ExecuteJobResult {
  const now = new Date();
  const unit = request.unit === "milliseconds" ? "milliseconds" : "seconds";
  const ts = unit === "milliseconds" ? now.getTime() : Math.floor(now.getTime() / 1000);

  return successResult({
    timestamp: ts,
    unit,
    iso8601: now.toISOString(),
    utc: now.toUTCString(),
  });
}

export function validateRequirements(_request: any): ValidationResult {
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `Timestamp now (${request.unit || "seconds"})`;
}
