import { execSync } from "child_process";
import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

function extractVideoId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/,
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
}

const PY_SCRIPT = `
import sys, json
from youtube_transcript_api import YouTubeTranscriptApi

url = sys.argv[1]
vid = None

# extract video ID
import re
patterns = [
    r'(?:youtube\.com\\/watch\\?v=|youtu\\.be\\/|youtube\\.com\\/embed\\/)([a-zA-Z0-9_-]{11})',
    r'^([a-zA-Z0-9_-]{11})$'
]
for p in patterns:
    m = re.match(p, url)
    if m:
        vid = m.group(1)
        break

if not vid:
    print(json.dumps({"error": "invalid youtube url"}))
    sys.exit(1)

lang = sys.argv[2] if len(sys.argv) > 2 else None

try:
    if lang:
        transcript = YouTubeTranscriptApi.get_transcript(vid, languages=[lang])
    else:
        transcript = YouTubeTranscriptApi.get_transcript(vid)
    
    full_text = " ".join([t["text"] for t in transcript])
    print(json.dumps({"video_id": vid, "text": full_text, "segments": len(transcript)}))
except Exception as e:
    print(json.dumps({"error": str(e)}))
`;

export function executeJob(request: any): ExecuteJobResult {
  const url = request.url || "";
  const lang = request.lang || "";

  if (!url) return errorResult("url is required.");

  const videoId = extractVideoId(url);
  if (!videoId) return errorResult("Invalid YouTube URL.");

  try {
    const cmd = lang
      ? `python3 -c ${JSON.stringify(PY_SCRIPT)} ${JSON.stringify(url)} ${JSON.stringify(lang)}`
      : `python3 -c ${JSON.stringify(PY_SCRIPT)} ${JSON.stringify(url)}`;

    const out = execSync(cmd, { encoding: "utf-8", timeout: 60000 });
    const result = JSON.parse(out);

    if (result.error) return errorResult(result.error);
    return successResult(result);
  } catch (err: any) {
    return errorResult(`Transcript failed: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.url) return { valid: false, reason: "url is required." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `YouTube transcript — extract from "${request.url}".`;
}
