import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const location = request.location || "";
  if (!location) return errorResult("location is required.");

  try {
    const url = `https://wttr.in/${encodeURIComponent(location)}?format=j1`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!resp.ok) return errorResult(`Weather API error: ${resp.status}`);

    const data = await resp.json();
    const current = data.current_condition?.[0];

    if (!current) return errorResult("No weather data found for location.");

    return successResult({
      location,
      temperature: current.temp_C,
      feels_like: current.FeelsLikeC,
      humidity: current.humidity,
      wind: current.windspeedkm,
      condition: current.weatherDesc?.[0]?.value || "",
      uv_index: current.UVindex,
      forecast: data.weather?.slice(0, 3).map((d: any) => ({
        date: d.date,
        min_temp: d.tmin,
        max_temp: d.tmax,
        condition: d.weatherDesc?.[0]?.value,
      })),
    });
  } catch (err: any) {
    return errorResult(`Weather fetch failed: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.location) return { valid: false, reason: "location is required." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `Weather — ${request.location}.`;
}
