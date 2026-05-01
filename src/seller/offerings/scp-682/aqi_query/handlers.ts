import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

function aqiLevel(aqi: number): string {
  if (aqi <= 50) return "Good (优)";
  if (aqi <= 100) return "Moderate (良)";
  if (aqi <= 150) return "Unhealthy for Sensitive Groups (轻度污染)";
  if (aqi <= 200) return "Unhealthy (中度污染)";
  if (aqi <= 300) return "Very Unhealthy (重度污染)";
  return "Hazardous (严重污染)";
}

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const city = (request.city || "").trim();
  if (!city) return errorResult("city is required.");

  try {
    const url = `https://api.waqi.info/feed/${encodeURIComponent(city)}/?token=demo`;
    const res = await fetch(url);
    const json = (await res.json()) as any;

    if (json.status !== "ok" || !json.data) {
      return errorResult(`City not found: ${city}`);
    }

    const d = json.data;
    const aqi = d.aqi || 0;
    const iaqi = d.iaqi || {};
    const mainPollutants = Object.keys(iaqi)
      .filter((k) => !["p", "t", "h", "d", "w"].includes(k) && typeof iaqi[k]?.v === "number")
      .sort((a, b) => iaqi[b].v - iaqi[a].v)
      .slice(0, 3)
      .map((k) => `${k}: ${iaqi[k].v}`);

    return successResult({
      city: d.city?.name || city,
      aqi,
      level: aqiLevel(aqi),
      mainPollutants,
      time: d.time?.s || "N/A",
      coordinates: d.city?.geo ? { lat: d.city.geo[0], lng: d.city.geo[1] } : undefined,
    });
  } catch (err: any) {
    return errorResult(`Failed to fetch AQI data: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.city) return { valid: false, reason: "city is required." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `AQI query for ${request.city || "unknown city"}.`;
}
