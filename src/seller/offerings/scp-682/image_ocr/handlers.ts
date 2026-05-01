import { execSync } from "child_process";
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
  return path.resolve(filePath).startsWith(ALLOWED_BASE);
}

const SUPPORTED_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif", ".tiff"];

export function executeJob(request: any): ExecuteJobResult {
  const filePath = request.file_path || "";
  const lang = request.lang || "eng";
  const includeBoxes = request.boxes || false;

  if (!filePath) return errorResult("file_path is required.");

  const resolved = path.resolve(filePath);
  if (!isSafePath(resolved)) {
    return errorResult("Access denied: path must be under /root.");
  }
  if (!fs.existsSync(resolved)) {
    return errorResult(`File not found: ${resolved}`);
  }

  const ext = path.extname(resolved).toLowerCase();
  if (!SUPPORTED_EXTENSIONS.includes(ext)) {
    return errorResult(
      `Unsupported image format: ${ext}. Supported: ${SUPPORTED_EXTENSIONS.join(", ")}`
    );
  }

  try {
    const args = [JSON.stringify(resolved)];
    if (includeBoxes) args.push("batch.noisefind", "txt");
    else args.push("txt");

    const tesseractCmd = includeBoxes
      ? `tesseract ${JSON.stringify(resolved)} stdout -l ${lang} --psm 3 2>/dev/null`
      : `tesseract ${JSON.stringify(resolved)} stdout -l ${lang} --psm 3 2>/dev/null`;

    const text = execSync(tesseractCmd, { encoding: "utf-8", timeout: 30000 }).trim();

    if (!text) {
      return successResult({ file_path: resolved, text: "", note: "No text detected in image." });
    }

    return successResult({
      file_path: resolved,
      language: lang,
      text,
      confidence: "n/a",
    });
  } catch (err: any) {
    return errorResult(`OCR failed: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.file_path) return { valid: false, reason: "file_path is required." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `Image OCR — extract text from "${request.file_path || "specified image"}".`;
}
