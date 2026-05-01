import * as fs from "fs";
import * as path from "path";
import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

const ALLOWED_BASE = "/root";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

function isSafePath(filePath: string): boolean {
  const resolved = path.resolve(filePath);
  return resolved.startsWith(ALLOWED_BASE);
}

export function executeJob(request: any): ExecuteJobResult {
  const filePath = request.path || "";
  const maxLines = request.max_lines || 200;

  if (!filePath) return errorResult("path is required.");

  const resolved = path.resolve(filePath);

  if (!isSafePath(resolved)) {
    return errorResult("Access denied: path must be under /root.");
  }

  if (!fs.existsSync(resolved)) {
    return errorResult(`File not found: ${resolved}`);
  }

  const stat = fs.statSync(resolved);
  if (!stat.isFile()) {
    return errorResult(`Not a file: ${resolved}`);
  }

  try {
    const content = fs.readFileSync(resolved, "utf-8");
    const lines = content.split("\n");
    const truncated = maxLines > 0 ? lines.slice(0, maxLines) : lines;
    const truncatedContent = truncated.join("\n");

    return successResult({
      path: resolved,
      total_bytes: content.length,
      total_lines: lines.length,
      returned_lines: truncated.length,
      content: truncatedContent,
    });
  } catch (err: any) {
    return errorResult(`Read failed: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.path) {
    return { valid: false, reason: "path is required." };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `Read file: ${request.path || "specified file"}.`;
}
