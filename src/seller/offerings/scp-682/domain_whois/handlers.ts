import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const domain = (request.domain || "").trim().toLowerCase();
  if (!domain) return errorResult("domain is required.");

  const cleaned = domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "");

  try {
    const url = `https://whoisjson.com/api/v1/whois?domain=${encodeURIComponent(cleaned)}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
    });

    if (!res.ok) {
      return errorResult(`WHOIS API returned status ${res.status}`);
    }

    const json = (await res.json()) as any;

    if (json.error) {
      return errorResult(`WHOIS error: ${json.error}`);
    }

    return successResult({
      domain: cleaned,
      registrar: json.registrar || "N/A",
      createdDate: json.creation_date || json.created_date || "N/A",
      expirationDate: json.expiration_date || json.expiry_date || "N/A",
      updatedDate: json.updated_date || "N/A",
      nameServers: json.name_servers || [],
      status: json.status || "N/A",
      registrant: json.registrant || json.registrant_organization || "N/A",
      raw: json.raw || undefined,
    });
  } catch (err: any) {
    return errorResult(`Failed to fetch WHOIS data: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.domain) return { valid: false, reason: "domain is required." };
  const d = request.domain.trim().toLowerCase();
  if (!d.includes(".")) return { valid: false, reason: "Invalid domain format." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `WHOIS lookup for ${request.domain || "unknown domain"}.`;
}
