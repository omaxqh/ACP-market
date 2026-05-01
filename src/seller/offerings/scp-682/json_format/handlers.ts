import { execSync } from "child_process";
import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export function executeJob(request: any): ExecuteJobResult {
  const input = request.input || "";
  const action = request.action || "format";
  const filter = request.filter || "";

  if (!input) return errorResult("input is required.");

  try {
    switch (action) {
      case "validate":
        JSON.parse(input);
        return successResult({ valid: true, message: "Valid JSON" });

      case "format":
        try {
          const parsed = JSON.parse(input);
          return successResult(JSON.stringify(parsed, null, 2));
        } catch {
          return errorResult("Invalid JSON — cannot format.");
        }

      case "minify":
        try {
          const parsed = JSON.parse(input);
          return successResult(JSON.stringify(parsed));
        } catch {
          return errorResult("Invalid JSON — cannot minify.");
        }

      case "query": {
        if (!filter) return errorResult("filter is required for action=query.");
        let jqResult: string;
        try {
          jqResult = execSync(
            `echo ${JSON.stringify(input)} | jq -r '${filter}' 2>/dev/null || echo "JQ_ERROR:${filter}"`,
            { timeout: 5000, encoding: "utf-8" }
          ).trim();
        } catch {
          jqResult = `JQ_ERROR:${filter}`;
        }
        if (jqResult.startsWith("JQ_ERROR:")) {
          return errorResult(`jq filter failed: ${jqResult.replace("JQ_ERROR:", "")}`);
        }
        return successResult({ filter, result: jqResult });
      }

      default:
        return errorResult(`Unknown action: ${action}`);
    }
  } catch (err: any) {
    return errorResult(`Error: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  const action = request.action || "format";
  if (!["format", "minify", "validate", "query"].includes(action)) {
    return {
      valid: false,
      reason: `Unknown action: ${action}. Use: format, minify, validate, query`,
    };
  }
  if (action === "query" && !request.filter) {
    return { valid: false, reason: "filter is required for action=query." };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  const action = request.action || "format";
  return `JSON ${action} — process a JSON string.`;
}
