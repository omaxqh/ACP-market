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
  const prNumber = parseInt(request.pr_number) || 0;
  const includeFiles = request.include_files !== false;
  const includeChecks = request.include_checks !== false;

  if (!repo || !prNumber) return errorResult("repo and pr_number are required.");

  try {
    // Get PR details
    const prJson = execSync(
      `gh pr view ${prNumber} --repo ${repo} --json title,body,state,author,assignees,reviews,comments,createdAt,updatedAt --jq '.'
  2>&1`,
      { encoding: "utf-8", timeout: 15000 }
    );
    const pr = JSON.parse(prJson);

    const result: any = {
      repo,
      pr_number: prNumber,
      title: pr.title,
      body: pr.body?.slice(0, 2000) || "",
      state: pr.state,
      author: pr.author?.login || "unknown",
      assignees: pr.assignees?.map((a: any) => a.login) || [],
      comments: pr.comments || 0,
      created_at: pr.createdAt,
      updated_at: pr.updatedAt,
    };

    if (includeFiles) {
      try {
        const filesJson = execSync(
          `gh pr view ${prNumber} --repo ${repo} --json files --jq '.files[] | {path,additions,deletions,status}' 2>&1`,
          { encoding: "utf-8", timeout: 15000 }
        );
        result.changed_files = JSON.parse(`[${filesJson.replace(/\n/g, ",")}]`);
        result.files_count = result.changed_files?.length || 0;
      } catch {
        result.files_count = 0;
      }
    }

    if (includeChecks) {
      try {
        const checksJson = execSync(
          `gh pr checks ${prNumber} --repo ${repo} --json name,status,conclusion 2>&1`,
          { encoding: "utf-8", timeout: 15000 }
        );
        result.checks = JSON.parse(checksJson);
      } catch {
        result.checks = [];
      }
    }

    return successResult(result);
  } catch (err: any) {
    return errorResult(`Failed to fetch PR: ${err.message}`);
  }
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.repo) return { valid: false, reason: "repo (owner/repo) is required." };
  if (!request.pr_number) return { valid: false, reason: "pr_number is required." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `GitHub PR summary — ${request.repo}/pull/${request.pr_number}.`;
}
