import { execSync } from "child_process";
import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

export function executeJob(request: any): ExecuteJobResult {
  const repo = request.repo || "";
  const title = request.title || "";
  const body = request.body || "";
  const labels = request.labels || [];
  const assignees = request.assignees || [];

  if (!repo || !title) return errorResult("repo and title are required.");

  try {
    let cmd = `gh issue create --repo ${repo} --title ${JSON.stringify(title)}`;
    if (body) cmd += ` --body ${JSON.stringify(body)}`;
    if (labels.length) cmd += ` --label ${labels.join(",")}`;
    if (assignees.length) cmd += ` --assignee ${assignees.join(",")}`;

    const out = execSync(cmd, { encoding: "utf-8", timeout: 15000 }).trim();
    const issueUrl = out;

    return successResult({
      repo,
      title,
      issue_url: issueUrl,
      labels,
      assignees,
    });
  } catch (err: any) {
    return errorResult(`Failed to create issue: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.repo) return { valid: false, reason: "repo is required." };
  if (!request.title) return { valid: false, reason: "title is required." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `GitHub issue — create on ${request.repo}: "${request.title?.slice(0, 40)}".`;
}
