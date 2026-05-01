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

export function executeJob(request: any): ExecuteJobResult {
  const filePath = request.file_path || "";
  const pages = request.pages;
  const maxPages = request.max_pages || 0;

  if (!filePath) return errorResult("file_path is required.");

  const resolved = path.resolve(filePath);
  if (!isSafePath(resolved)) {
    return errorResult("Access denied: path must be under /root.");
  }
  if (!fs.existsSync(resolved)) {
    return errorResult(`File not found: ${resolved}`);
  }

  try {
    // Get page count
    const pageCountOut = execSync(
      `pdfinfo "${resolved}" 2>/dev/null | grep "^Pages:" | awk '{print $2}'`,
      { encoding: "utf-8", timeout: 10000 }
    ).trim();

    const totalPages = parseInt(pageCountOut) || 0;
    if (totalPages === 0) {
      return errorResult("Could not read PDF — may be corrupted or password-protected.");
    }

    // Build page range
    let pageRange = "";
    if (Array.isArray(pages) && pages.length > 0) {
      const sorted = pages
        .map((p: number) => Math.max(1, Math.min(p, totalPages)))
        .sort((a, b) => a - b);
      pageRange = sorted.join(",");
    } else if (maxPages > 0) {
      pageRange = `1-${Math.min(maxPages, totalPages)}`;
    }

    const extractCmd = pageRange
      ? `pdftotext -f 1 -l ${pageRange.includes(",") ? pageRange.split(",")[pageRange.split(",").length - 1] : pageRange} "${resolved}" - 2>/dev/null`
      : `pdftotext "${resolved}" - 2>/dev/null`;

    // Actually use page range properly
    let text: string;
    if (pageRange) {
      const pagesArg = pageRange.includes(",") ? pageRange.split(",")[0] : pageRange;
      const lastPage = pageRange.includes(",")
        ? pageRange.split(",").slice(-1)[0]
        : maxPages > 0
          ? String(maxPages)
          : String(totalPages);
      text = execSync(
        `pdftotext -f ${pagesArg.split("-")[0] || 1} -l ${lastPage} "${resolved}" - 2>/dev/null`,
        { encoding: "utf-8", timeout: 30000 }
      ).trim();
    } else {
      text = execSync(`pdftotext "${resolved}" - 2>/dev/null`, {
        encoding: "utf-8",
        timeout: 30000,
      }).trim();
    }

    return successResult({
      file_path: resolved,
      total_pages: totalPages,
      extracted_pages: pageRange || `1-${totalPages}`,
      text,
      bytes: Buffer.byteLength(text, "utf-8"),
    });
  } catch (err: any) {
    return errorResult(`PDF extraction failed: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.file_path) return { valid: false, reason: "file_path is required." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `PDF extract — extract text from "${request.file_path || "specified PDF"}".`;
}
