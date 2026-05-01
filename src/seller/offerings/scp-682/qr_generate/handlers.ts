import * as qr from "qrcode";
import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export async function executeJob(request: any): Promise<ExecuteJobResult> {
  const content = request.content || "";
  const size = request.size || 256;

  if (!content) return errorResult("content is required.");

  try {
    const pngDataUrl = await qr.toDataURL(content, {
      width: size,
      margin: 2,
      errorCorrectionLevel: "M",
    });

    // Strip the data:image/png;base64, prefix to get pure base64
    const pngBase64 = pngDataUrl.replace(/^data:image\/png;base64,/, "");

    return successResult({
      content,
      size,
      qr_png_base64: pngBase64,
      note: "Render: decode base64 to PNG, or use the data URL directly in an <img> tag.",
      data_url: pngDataUrl,
    });
  } catch (err: any) {
    return errorResult(`QR generation failed: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.content || request.content.trim().length === 0) {
    return { valid: false, reason: "content is required." };
  }
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `QR code — generate from "${request.content?.slice(0, 60)}"`;
}
