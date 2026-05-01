import type { ExecuteJobResult, ValidationResult } from "../../../runtime/offeringTypes.js";

function successResult(data: unknown): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "success", data }) };
}

function errorResult(reason: string): ExecuteJobResult {
  return { deliverable: JSON.stringify({ status: "error", reason }) };
}

function detectLanguage(code: string): string {
  if (/^import\s/S.test(code) || /^from\s+\S+\s+import/m.test(code)) return "python";
  if (/^\s*\(defun/m.test(code) || /^\s*\(def/m.test(code)) return "lisp";
  if (/<?php/m.test(code)) return "php";
  if (/^\s*fn\s/m.test(code) || /let\s+mut\s/m.test(code) || /println!\(/m.test(code))
    return "rust";
  if (/^\s*func\s/m.test(code) || /package\s+main/m.test(code)) return "go";
  if (/^\s*func\s/m.test(code) && /swift/im.test(code)) return "swift";
  if (/^\s*fun\s/m.test(code) || (/val\s+\w+\s*=/m.test(code) && /kotlin/im.test(code)))
    return "kotlin";
  if (/^\s*class\s/m.test(code) && /def\s+initialize/m.test(code)) return "ruby";
  if (/^\s*func\s/m.test(code) && /->/.test(code)) return "swift";
  if (
    /^\s*export\s/m.test(code) ||
    /const\s+\w+\s*=\s*\(.*\)\s*=>/m.test(code) ||
    /interface\s+\w+/m.test(code) ||
    /:\s*(string|number|boolean|void)/m.test(code)
  )
    return "typescript";
  if (
    /^\s*function\s/m.test(code) ||
    /var\s|let\s|const\s/.test(code) ||
    /=>\s*{/.test(code) ||
    /console\.log/m.test(code)
  )
    return "javascript";
  if (/^\s*public\s+class/m.test(code) || /System\.out\.print/m.test(code)) return "java";
  if (/^\s*#\s*include/m.test(code) || /printf\s*\(/m.test(code) || /int\s+main/m.test(code))
    return "c";
  if (/^\s*using\s/m.test(code) || /Console::Write/m.test(code)) return "csharp";
  if (/^\s*SELECT\s/m.test(code)) return "sql";
  if (/^\s*<\?xml/m.test(code) || /<\/\w+>/m.test(code)) return "html/xml";
  if (/^\s*def\s/m.test(code) || (/print\s*\(/m.test(code) && !/console\./m.test(code)))
    return "python";
  return "unknown";
}

interface Pattern {
  regex: RegExp;
  description: string;
}
const PATTERNS: Pattern[] = [
  { regex: /function\s+(\w+)/, description: "Defines a function named $1" },
  { regex: /def\s+(\w+)\s*\(/, description: "Defines a function/method named $1" },
  { regex: /class\s+(\w+)/, description: "Declares a class named $1" },
  { regex: /if\s*[\(]/, description: "Contains conditional logic (if statement)" },
  {
    regex: /for\s*[\(]|\.forEach|\.map\(|list comprehension|range\(/,
    description: "Iterates over data (loop)",
  },
  { regex: /while\s*[\(]/, description: "Contains a while loop" },
  {
    regex: /try\s*[\{:]|try\s*\(|except\s+|catch\s*[\(]/,
    description: "Handles exceptions/errors",
  },
  { regex: /return\s/, description: "Returns a value" },
  { regex: /import\s|from\s+\S+\s+import|require\s*\(/, description: "Imports external modules" },
  { regex: /async\s|await\s|Promise|\.then\(/, description: "Uses asynchronous operations" },
  {
    regex: /fetch\(|axios|requests\.(get|post)|http\.get/,
    description: "Makes HTTP/network requests",
  },
  { regex: /console\.log|print\s*\(|printf|System\.out/, description: "Produces output/logging" },
  { regex: /SELECT\s|INSERT\s|UPDATE\s|DELETE\s/, description: "Performs database operations" },
  { regex: /Math\.|math\.|numpy|pandas/, description: "Performs mathematical calculations" },
  { regex: /\.sort\(|sorted\(|\.reverse\(/, description: "Sorts or reverses data" },
  {
    regex: /\.filter\(|\.find\(|\.search\(|re\.compile|\.match\(/,
    description: "Filters or searches data",
  },
  { regex: /=\s*\[|\[\]/, description: "Creates or works with arrays/lists" },
  {
    regex: /new\s+Map|new\s+Set|dict\(|{\s*\S+\s*:/,
    description: "Works with maps/dictionaries/sets",
  },
  { regex: /\.read|\.write|open\(|fs\.|File\(/, description: "Reads or writes files" },
  {
    regex: /router\.|app\.(get|post|put|delete)|@app\.route|@\w+\.(get|post)/,
    description: "Defines API routes/endpoints",
  },
];

function assessComplexity(code: string): string {
  const lines = code.split("\n").length;
  const branches = (code.match(/if\s|else|elif|switch|case\s/g) || []).length;
  const loops = (code.match(/for\s|while\s|\.forEach|\.map|\.filter/g) || []).length;
  const score = lines * 0.1 + branches * 2 + loops * 1.5;
  if (score < 5) return "low";
  if (score < 15) return "medium";
  return "high";
}

export function executeJob(request: any): ExecuteJobResult {
  const code = request.code || "";
  if (!code) return errorResult("code is required.");

  const language = detectLanguage(code);
  const lineCount = code.split("\n").length;
  const complexity = assessComplexity(code);

  const detectedOperations: string[] = [];
  for (const p of PATTERNS) {
    const m = code.match(p.regex);
    if (m) {
      let desc = p.description.replace("$1", m[1] || "");
      if (!detectedOperations.includes(desc)) detectedOperations.push(desc);
    }
  }

  const purpose =
    detectedOperations.length > 0
      ? `This ${language} code ${detectedOperations
          .slice(0, 3)
          .map((d, i) => (i === 0 ? d.toLowerCase() : d.toLowerCase()))
          .join(", ")}.`
      : `This appears to be ${language} code. Static analysis could not determine a clear purpose.`;

  return successResult({
    language,
    lineCount,
    complexity,
    purpose,
    operations: detectedOperations,
    codeSnippet: code.slice(0, 200) + (code.length > 200 ? "..." : ""),
  });
}

export function validateRequirements(request: any): ValidationResult {
  if (!request.code) return { valid: false, reason: "code is required." };
  return { valid: true };
}

export function requestPayment(request: any): string {
  return `Code explanation — ${detectLanguage(request.code || "")} snippet.`;
}
