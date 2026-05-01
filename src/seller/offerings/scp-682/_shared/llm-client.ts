/**
 * Shared LLM client for ACP seller handlers.
 * Calls OpenCode Go API with dual-protocol support:
 *  - OpenAI chat/completions: qwen3.6-plus, glm-5.1, kimi-k2.6, etc.
 *  - Anthropic /messages: deepseek-v4-flash, deepseek-v4-pro, minimax-m2.7, minimax-m2.5
 *
 * Key finding (verified 2026-04-26):
 *  - OpenAI format: Authorization: Bearer <key>
 *  - Anthropic format: x-api-key: <key> + anthropic-version: 2023-06-01
 *  - Anthropic format requires content blocks array: [{type:"text", text:"..."}]
 *  - Anthropic format: system goes in top-level "system" field, NOT in messages array
 *  - All endpoints share same API key (same subscription)
 *
 * Model routing (per user spec):
 *  - Multimodal tasks → qwen3.6-plus (OpenAI format)
 *  - Text tasks → deepseek-v4-flash (Anthropic format)
 *  - Fallback: glm-5.1 (OpenAI format)
 */

const OPENCODE_GO_BASE_URL = "https://opencode.ai/zen/go/v1";

// Models that use Anthropic /messages format on OpenCode Go
const ANTHROPIC_FORMAT_MODELS = new Set([
  "deepseek-v4-flash",
  "deepseek-v4-pro",
  "minimax-m2.7",
  "minimax-m2.5",
]);

function getApiKey(): string {
  const envKey = process.env.OPENCODE_GO_API_KEY;
  if (envKey) return envKey;

  try {
    const fs = require("fs");
    const path = require("path");
    const configPath = path.join(process.env.HOME || "/root", ".openclaw", "openclaw.json");
    const config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
    const key = config?.models?.providers?.["opencode-go"]?.apiKey;
    if (key && typeof key === "string") return key;
  } catch {
    // fall through
  }

  throw new Error(
    "No OpenCode Go API key found. Set OPENCODE_GO_API_KEY env var or configure in openclaw.json"
  );
}

function isAnthropicFormat(model: string): boolean {
  return ANTHROPIC_FORMAT_MODELS.has(model);
}

export interface LLMCallOptions {
  model?: string;
  systemPrompt?: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
  /** Image URLs for multimodal input (requires multimodal-capable model like qwen3.6-plus) */
  imageUrls?: string[];
}

/**
 * Call OpenAI-compatible /chat/completions endpoint.
 * Uses: Authorization: Bearer <key>
 */
async function callOpenAI(apiKey: string, opts: LLMCallOptions): Promise<string> {
  const model = opts.model || "deepseek-v4-flash";
  const maxTokens = opts.maxTokens || 8000;
  const temperature = opts.temperature ?? 0.7;

  const messages: any[] = [];

  if (opts.systemPrompt) {
    messages.push({ role: "system", content: opts.systemPrompt });
  }

  // Build user message — supports multimodal (image_url) for models like qwen3.6-plus
  if (opts.imageUrls && opts.imageUrls.length > 0) {
    const content: any[] = [
      { type: "text", text: opts.userPrompt },
      ...opts.imageUrls.map((url) => ({
        type: "image_url",
        image_url: { url },
      })),
    ];
    messages.push({ role: "user", content });
  } else {
    messages.push({ role: "user", content: opts.userPrompt });
  }

  const body = { model, max_tokens: maxTokens, temperature, messages };

  const response = await fetch(`${OPENCODE_GO_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "unknown error");
    throw new Error(`OpenAI API error ${response.status}: ${errText}`);
  }

  const data: any = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error(`Empty OpenAI response: ${JSON.stringify(data).slice(0, 500)}`);
  }
  return content;
}

/**
 * Call Anthropic-compatible /messages endpoint (DeepSeek V4, MiniMax on OpenCode Go).
 * Uses: x-api-key: <key> + anthropic-version: 2023-06-01
 * Content MUST be blocks array format — plain string causes "Empty input messages" error.
 */
async function callAnthropic(apiKey: string, opts: LLMCallOptions): Promise<string> {
  const model = opts.model || "deepseek-v4-flash";
  const maxTokens = opts.maxTokens || 8000;
  const temperature = opts.temperature ?? 0.7;

  const body: any = {
    model,
    max_tokens: maxTokens,
    temperature,
  };

  // System prompt goes in top-level "system" field (Anthropic format)
  if (opts.systemPrompt) {
    body.system = opts.systemPrompt;
  }

  // Content blocks array format — verified required by OpenCode Go Anthropic endpoint
  const userContent: any[] = [{ type: "text", text: opts.userPrompt }];
  if (opts.imageUrls && opts.imageUrls.length > 0) {
    for (const url of opts.imageUrls) {
      userContent.push({ type: "image", source: { type: "url", url } });
    }
  }
  body.messages = [{ role: "user", content: userContent }];

  const response = await fetch(`${OPENCODE_GO_BASE_URL}/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "unknown error");
    throw new Error(`Anthropic API error ${response.status}: ${errText}`);
  }

  const data: any = await response.json();
  const content = data?.content?.[0]?.text;
  if (!content) {
    throw new Error(`Empty Anthropic response: ${JSON.stringify(data).slice(0, 500)}`);
  }
  return content;
}

/**
 * Unified LLM call — picks the right protocol based on model name.
 */
export async function callLLM(opts: LLMCallOptions): Promise<string> {
  const apiKey = getApiKey();
  const model = opts.model || "deepseek-v4-flash";

  if (isAnthropicFormat(model)) {
    return callAnthropic(apiKey, opts);
  }
  return callOpenAI(apiKey, opts);
}

/**
 * Call LLM with retry on transient errors (429, 503, network issues).
 */
export async function callLLMWithRetry(opts: LLMCallOptions, retries = 1): Promise<string> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await callLLM(opts);
    } catch (err: any) {
      const msg = err.message || "";
      const isTransient =
        msg.includes("429") ||
        msg.includes("503") ||
        msg.includes("network") ||
        msg.includes("ECONNRESET");
      if (attempt < retries && isTransient) {
        await new Promise((r) => setTimeout(r, 2000));
        continue;
      }
      throw err;
    }
  }
  throw new Error("Unreachable");
}

/**
 * Detect image URLs in user input.
 */
export function detectImageUrls(text: string): string[] {
  const imagePattern =
    /https?:\/\/[^\s"'<>)\]]+\.(?:png|jpg|jpeg|gif|webp|svg)(?:\?[^\s"'<>)\]]*)?/gi;
  const matches = text.match(imagePattern) || [];
  return [...matches];
}

/**
 * Pick model based on input: multimodal if images detected, text model otherwise.
 */
export function pickModel(
  input: string,
  forceModel?: string
): { model: string; imageUrls: string[] } {
  if (forceModel) return { model: forceModel, imageUrls: [] };

  const imageUrls = detectImageUrls(input);
  if (imageUrls.length > 0) {
    return { model: "qwen3.6-plus", imageUrls };
  }
  return { model: "deepseek-v4-flash", imageUrls: [] };
}
