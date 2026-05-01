import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export function executeJob(request: any): ExecuteJobResult {
  const title = request.title;
  const body = request.body || "";
  const subreddit = request.subreddit;
  const nsfw = request.nsfw === true;
  const spoiler = request.spoiler === true;

  if (!title) return errorResult("title is required.");
  if (!subreddit) return errorResult("subreddit is required.");

  // This handler expects Reddit API credentials to be configured externally.
  // For now, return the structured payload for the runtime to dispatch.
  return successResult({
    action: "reddit_submit",
    title,
    body,
    subreddit,
    nsfw,
    spoiler,
    note: "Reddit API integration required on runtime side. Payload ready for dispatch.",
  });
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.title) return { valid: false, reason: "title is required." };
  if (!request.subreddit) return { valid: false, reason: "subreddit is required." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `Reddit post to r/${request.subreddit || "?"} — "${(request.title || "").slice(0, 40)}"`;
}
