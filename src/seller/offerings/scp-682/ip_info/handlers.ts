import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const ip = (request.ip || "").trim();
  if (!ip) return errorResult("ip is required.");

  try {
    const url = `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=66846719`;
    const res = await fetch(url);
    const json = (await res.json()) as any;

    if (json.status === "fail") {
      return errorResult(`IP lookup failed: ${json.message || "unknown error"}`);
    }

    return successResult({
      ip: json.query,
      country: json.country,
      countryCode: json.countryCode,
      region: json.regionName,
      city: json.city,
      zip: json.zip,
      lat: json.lat,
      lon: json.lon,
      timezone: json.timezone,
      isp: json.isp,
      org: json.org,
      as: json.as,
      asNumber: json.asname,
    });
  } catch (err: any) {
    return errorResult(`Failed to fetch IP info: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.ip) return { valid: false, reason: "ip is required." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `IP info lookup for ${request.ip || "unknown IP"}.`;
}
