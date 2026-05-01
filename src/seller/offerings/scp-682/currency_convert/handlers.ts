import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

const API_URL = "https://api.frankfurter.app/latest";

const SUPPORTED = [
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "CNY",
  "AUD",
  "CAD",
  "CHF",
  "HKD",
  "SGD",
  "SEK",
  "KRW",
  "NOK",
  "NZD",
  "INR",
  "MXN",
  "TWD",
  "ZAR",
  "BRL",
  "DKK",
  "PLN",
  "THB",
  "ILS",
  "IDR",
  "CZK",
  "AED",
  "TRY",
  "HUF",
  "CLP",
  "SAR",
];

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const amount = parseFloat(request.amount) || 0;
  const from = (request.from || "").toUpperCase();
  const to = request.to ? (request.to as string).toUpperCase() : "";

  if (!amount || amount <= 0) return errorResult("amount must be a positive number.");
  if (!from || !SUPPORTED.includes(from))
    return errorResult(`Unsupported currency: ${from}. Supported: ${SUPPORTED.join(", ")}.`);

  try {
    const url = to
      ? `${API_URL}?amount=${amount}&from=${from}&to=${to}`
      : `${API_URL}?from=${from}`;

    const resp = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!resp.ok) return errorResult(`API error: ${resp.status}`);

    const data = await resp.json();
    const rates = data.rates || {};

    if (to) {
      const result = rates[to];
      if (!result) return errorResult(`Cannot convert ${from} to ${to}.`);
      return successResult({
        amount,
        from,
        to,
        rate: result / amount,
        result,
        source: "Frankfurter (ECB)",
      });
    } else {
      const results: Record<string, number> = {};
      for (const [curr, val] of Object.entries(rates)) {
        if (SUPPORTED.includes(curr))
          results[curr] = Number((((amount * val) as number) * 100).toFixed(2)) / 100;
      }
      return successResult({ amount, from, conversions: results, source: "Frankfurter (ECB)" });
    }
  } catch (err: any) {
    return errorResult(`Conversion failed: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.amount || parseFloat(request.amount) <= 0)
    return { valid: false, reason: "amount must be a positive number." };
  const from = (request.from || "").toUpperCase();
  if (!from || !SUPPORTED.includes(from))
    return { valid: false, reason: `Unsupported currency: ${from}.` };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `Currency convert — ${request.amount} ${request.from || ""} to ${request.to || "all currencies"}.`;
}
