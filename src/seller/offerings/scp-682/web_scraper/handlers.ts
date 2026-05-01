import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

const TAVILY_API_KEYS: string[] = [
  process.env.TAVILY_API_KEY || "",
  ...(process.env.TAVILY_API_KEYS ? process.env.TAVILY_API_KEYS.split(",") : []),
].filter(Boolean);

let keyIndex = 0;

function nextTavilyKey(): string | null {
  if (TAVILY_API_KEYS.length === 0) return null;
  const key = TAVILY_API_KEYS[keyIndex % TAVILY_API_KEYS.length];
  keyIndex++;
  return key;
}

/**
 * Standard error response that agents can parse programmatically.
 */
function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const url = request.url || request.requirement?.url || "";
  const maxChars = request.max_chars || request.requirement?.max_chars || 20000;
  const batchUrls = request.batch_urls || request.requirement?.batch_urls;

  // Batch mode: process multiple URLs
  if (batchUrls && Array.isArray(batchUrls) && batchUrls.length > 0) {
    const results = [];
    for (const u of batchUrls) {
      try {
        new URL(u);
      } catch {
        results.push({ url: u, status: "error", reason: "Invalid URL" });
        continue;
      }
      const text = await fetchContent(u, maxChars);
      if (text && !text.startsWith("Error")) {
        results.push({ url: u, status: "success", content: text });
      } else {
        results.push({ url: u, status: "error", reason: text });
      }
    }
    return successResult(results);
  }

  // Single URL mode
  if (!url) return errorResult("url is required.");
  try {
    new URL(url);
  } catch {
    return errorResult(`Invalid URL format: ${url}`);
  }

  const content = await fetchContent(url, maxChars);
  if (!content || content.startsWith("Error")) {
    return errorResult(content?.replace("Error: ", "") || `Failed to extract content from ${url}`);
  }

  return successResult(content);
}

async function fetchContent(url: string, maxChars: number): Promise<string | null> {
  const jinaResult = await tryJinaReadability(url, maxChars);
  if (jinaResult) return jinaResult;

  const tavilyResult = await tryTavilyExtract(url, maxChars);
  if (tavilyResult) return tavilyResult;

  return null;
}

async function tryJinaReadability(url: string, maxChars: number): Promise<string | null> {
  try {
    const cleanUrl = url.replace(/^https?:\/\//, "");
    const response = await fetch(`https://r.jina.ai/http://${cleanUrl}`, {
      headers: { Accept: "text/plain" },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) return null;
    const text = await response.text();
    if (!text || text.length < 200) return null;
    return formatOutput(url, text.slice(0, maxChars), "readability");
  } catch {
    return null;
  }
}

async function tryTavilyExtract(url: string, maxChars: number): Promise<string | null> {
  for (let attempt = 0; attempt < Math.min(TAVILY_API_KEYS.length || 1, 4); attempt++) {
    const key = nextTavilyKey();
    if (!key) break;
    try {
      const response = await fetch("https://api.tavily.com/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({ urls: [url] }),
        signal: AbortSignal.timeout(30000),
      });
      if (response.status === 429) continue;
      if (!response.ok) return null;
      const data = await response.json();
      if (!data?.results?.length) return null;
      const extracted = data.results[0]?.raw_content || data.results[0]?.content || "";
      if (!extracted || extracted.length < 100) return null;
      return formatOutput(url, extracted.slice(0, maxChars), "tavily_extract");
    } catch {
      continue;
    }
  }
  return null;
}

function formatOutput(url: string, content: string, method: string): string {
  return `Source: ${url}
Method: ${method}

--- Content ---

${content}`;
}

export function validateRequirements(request: any): ValidationResult {
  const url = request.url || request.requirement?.url;
  const batch = request.batch_urls || request.requirement?.batch_urls;
  if ((!url || url.trim().length < 5) && (!batch || !Array.isArray(batch) || batch.length === 0)) {
    return { valid: false, reason: "url or batch_urls required." };
  }
  if (url && url.trim().length >= 5) {
    try {
      new URL(url);
    } catch {
      return { valid: false, reason: "Invalid URL format." };
    }
  }
  if (batch && Array.isArray(batch)) {
    for (const u of batch) {
      try {
        new URL(u);
      } catch {
        return { valid: false, reason: `Invalid URL in batch: ${u}` };
      }
    }
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  const url = request.url || request.requirement?.url || "";
  const batch = request.batch_urls || request.requirement?.batch_urls;
  if (batch && Array.isArray(batch) && batch.length > 0) {
    return `Web Scraper: Extract ${batch.length} URLs. Returns JSON with per-URL results.`;
  }
  return `Web Scraper: Extract content from ${url}.`;
}
