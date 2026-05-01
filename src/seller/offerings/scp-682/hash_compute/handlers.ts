import { execSync } from "child_process";
import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export function executeJob(request: any): ExecuteJobResult {
  const text = request.text || "";
  const algorithm = request.algorithm || "sha256";

  if (!text) return errorResult("text is required.");

  const algMap: Record<string, string> = {
    md5: "md5",
    sha1: "sha1",
    sha256: "sha256",
    sha512: "sha512",
  };

  const alg = algMap[algorithm];
  if (!alg)
    return errorResult(`Unsupported algorithm: ${algorithm}. Use: md5, sha1, sha256, sha512`);

  try {
    const result = execSync(`echo -n ${JSON.stringify(text)} | openssl dgst -${alg}`, {
      timeout: 5000,
      encoding: "utf-8",
    }).trim();

    // openssl output: "(stdin)= <hash>"
    const hash = result.replace(/^.*=\s*/, "");
    return successResult({ algorithm, hash });
  } catch (err: any) {
    return errorResult(`Hash computation failed: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!["md5", "sha1", "sha256", "sha512"].includes(request.algorithm)) {
    return { valid: false, reason: "Algorithm must be: md5, sha1, sha256, sha512" };
  }
  if (!request.text) {
    return { valid: false, reason: "text is required." };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `Hash compute (${request.algorithm || "sha256"}) — generate a hash from a string.`;
}
