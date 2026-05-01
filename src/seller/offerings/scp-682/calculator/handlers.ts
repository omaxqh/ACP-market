import { execSync } from "child_process";
import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export function executeJob(request: any): ExecuteJobResult {
  const expr = request.expression || "";

  if (!expr) return errorResult("expression is required.");

  // Safety: only allow safe characters
  const safe = /^[0-9+\-*/.%^() ,a-z_A-Z;= \t\n]+$/;
  if (!safe.test(expr) || /[;|&`$(){}]/.test(expr.replace(/\(/g, "").replace(/\)/g, ""))) {
    return errorResult("Expression contains disallowed characters.");
  }

  try {
    // Pre-load math library for sqrt/sin/cos/log/ln etc
    const result = execSync(`echo ${JSON.stringify(expr)} | bc -l 2>&1`, {
      timeout: 5000,
      encoding: "utf-8",
    }).trim();

    if (result.includes("error") || result.includes("syntax")) {
      return errorResult(`bc error: ${result}`);
    }

    return successResult({ expression: expr, result });
  } catch (err: any) {
    return errorResult(`Calculation failed: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.expression || request.expression.trim().length === 0) {
    return { valid: false, reason: "expression is required." };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `Calculator — evaluate ${request.expression || "a mathematical expression"}.`;
}
