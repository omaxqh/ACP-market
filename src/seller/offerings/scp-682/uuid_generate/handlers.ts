import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";
import { randomUUID } from "crypto";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

export function executeJob(request: any): ExecuteJobResult {
  const count = Math.min(Math.max(Math.floor(request.count) || 1, 1), 1000);
  const uuids: string[] = [];
  for (let i = 0; i < count; i++) {
    uuids.push(randomUUID());
  }
  return successResult({ count: uuids.length, uuids });
}

export function validateRequirements(request: any): ValidationResult {
  const count = request.count ?? 1;
  if (typeof count === "number" && (count < 1 || count > 1000)) {
    return { valid: false, reason: "count must be between 1 and 1000." };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  const count = request.count || 1;
  return `Generate ${count} UUID v4`;
}
