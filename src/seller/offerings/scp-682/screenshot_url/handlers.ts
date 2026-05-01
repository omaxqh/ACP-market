import puppeteer from "puppeteer-core";
import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

const CHROME_PATH = "/usr/bin/google-chrome";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const url = request.url || "";
  const width = request.width || 1280;
  const height = request.height || 800;
  const fullPage = request.full_page !== false;
  const delayMs = request.delay_ms || 2000;

  if (!url) return errorResult("url is required.");

  try {
    new URL(url);
  } catch {
    return errorResult("Invalid URL format.");
  }

  let browser;
  try {
    browser = await puppeteer.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
    });

    const page = await browser.newPage();
    await page.setViewport({ width, height });
    await page.goto(url, { waitUntil: "networkidle2", timeout: 30000 });

    if (delayMs > 0) {
      await new Promise((r) => setTimeout(r, delayMs));
    }

    const screenshot = await page.screenshot({
      encoding: "base64",
      fullPage,
    });

    await browser.close();

    return successResult({
      url,
      width,
      height,
      full_page: fullPage,
      screenshot_base64: screenshot,
      note: "Render: decode base64 to PNG file.",
    });
  } catch (err: any) {
    if (browser) await browser.close();
    return errorResult(`Screenshot failed: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.url) return { valid: false, reason: "url is required." };
  try {
    new URL(request.url);
  } catch {
    return { valid: false, reason: "Invalid URL format." };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `Screenshot URL — capture "${request.url || "specified URL"}".`;
}
