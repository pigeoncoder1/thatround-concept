/**
 * Live AI with safeguards. The builder copies this file unchanged into
 * prototypes/<slug>/lib/live-ai.ts (or src/lib/ if the app uses a src dir).
 *
 * What it enforces:
 * - The API key is read on the server only (ANTHROPIC_API_KEY; never a NEXT_PUBLIC_ var).
 *   The `server-only` import makes the build fail if a client component imports this file.
 * - Kill switch: LIVE_AI=false serves sample output. A missing key does the same.
 * - A cheap, fast model and a hard cap on output tokens and input length.
 * - Per-IP rate limit (default 10 requests an hour) plus an hourly ceiling per server instance.
 * - Every failure (API error, refusal, rate limit, empty output) falls back to the caller's
 *   sample output, labelled as a sample. It never throws to the client or leaks error details.
 *
 * Limits are in memory, so they apply per server instance and reset on a cold start.
 * The hard cap on spend is the monthly spend limit on the API key's workspace.
 */
import "server-only";
import Anthropic from "@anthropic-ai/sdk";

const MODEL = process.env.AI_MODEL || "claude-haiku-5-5";
const MAX_TOKENS = envInt("AI_MAX_TOKENS", 800, 64, 1500);
const PER_IP_PER_HOUR = envInt("AI_RATE_LIMIT_PER_HOUR", 10, 1, 100);
const INSTANCE_PER_HOUR = envInt("AI_INSTANCE_LIMIT_PER_HOUR", 200, 1, 5000);
const MAX_INPUT_CHARS = envInt("AI_MAX_INPUT_CHARS", 4000, 100, 20000);
const HOUR_MS = 60 * 60 * 1000;

export type FallbackReason =
  | "disabled"
  | "no-key"
  | "rate-limited"
  | "busy"
  | "refused"
  | "empty"
  | "error";

export type AiResult =
  | { mode: "live"; text: string; model: string; truncated: boolean }
  | { mode: "sample"; text: string; reason: FallbackReason; notice: string };

const NOTICES: Record<FallbackReason, string> = {
  disabled: "Sample output: live AI is switched off for this demo.",
  "no-key": "Sample output: live AI isn't set up for this demo yet.",
  "rate-limited": `Sample output: you've used this demo's ${PER_IP_PER_HOUR} live requests for the hour.`,
  busy: "Sample output: this demo has reached its hourly limit for live requests.",
  refused: "Sample output: the model declined this request.",
  empty: "Sample output: the live model returned nothing usable.",
  error: "Sample output: the live model couldn't be reached.",
};

/** For a status badge on page load. Says nothing about the key beyond whether one is set. */
export function liveAiAvailable(): boolean {
  return process.env.LIVE_AI !== "false" && Boolean(process.env.ANTHROPIC_API_KEY);
}

/**
 * Run one AI call, or return the labelled sample.
 * `system` must be a fixed string from server code. `prompt` is built from validated user
 * input; it is truncated to AI_MAX_INPUT_CHARS here as a backstop.
 */
export async function generate(opts: {
  req: Request;
  system: string;
  prompt: string;
  sample: string;
}): Promise<AiResult> {
  const sample = (reason: FallbackReason): AiResult => ({
    mode: "sample",
    text: opts.sample,
    reason,
    notice: NOTICES[reason],
  });

  if (process.env.LIVE_AI === "false") return sample("disabled");
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return sample("no-key");

  const limited = takeRateLimitSlot(clientIp(opts.req));
  if (limited) return sample(limited);

  try {
    const response = await getClient(apiKey).messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: opts.system,
      output_config: { effort: "low" },
      messages: [{ role: "user", content: opts.prompt.slice(0, MAX_INPUT_CHARS) }],
    });

    if (response.stop_reason === "refusal") return sample("refused");

    const text = response.content
      .flatMap((block) => (block.type === "text" ? [block.text] : []))
      .join("")
      .trim();
    if (!text) return sample("empty");

    return {
      mode: "live",
      text,
      model: MODEL,
      truncated: response.stop_reason === "max_tokens",
    };
  } catch (error) {
    // Log the kind of failure only: never the request, the response body or the key.
    if (error instanceof Anthropic.AuthenticationError) {
      console.error("[live-ai] authentication failed: check ANTHROPIC_API_KEY in Vercel");
    } else if (error instanceof Anthropic.RateLimitError) {
      console.error("[live-ai] Anthropic rate or spend limit reached");
    } else if (error instanceof Anthropic.APIConnectionError) {
      console.error("[live-ai] could not reach the Anthropic API");
    } else if (error instanceof Anthropic.APIError) {
      console.error(`[live-ai] Anthropic API error, status ${error.status ?? "unknown"}`);
    } else {
      console.error("[live-ai] unexpected error", error instanceof Error ? error.name : typeof error);
    }
    return sample("error");
  }
}

let client: Anthropic | null = null;

function getClient(apiKey: string): Anthropic {
  client ??= new Anthropic({ apiKey, maxRetries: 1, timeout: 20_000 });
  return client;
}

/** Vercel sets x-real-ip and x-forwarded-for itself, so clients can't spoof them there. */
export function clientIp(req: Request): string {
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}

const hitsByIp = new Map<string, number[]>();
let instanceHits: number[] = [];

function takeRateLimitSlot(ip: string): FallbackReason | null {
  const now = Date.now();
  const cutoff = now - HOUR_MS;

  instanceHits = instanceHits.filter((t) => t > cutoff);
  if (instanceHits.length >= INSTANCE_PER_HOUR) return "busy";

  const recent = (hitsByIp.get(ip) ?? []).filter((t) => t > cutoff);
  if (recent.length >= PER_IP_PER_HOUR) {
    hitsByIp.set(ip, recent);
    return "rate-limited";
  }

  recent.push(now);
  hitsByIp.set(ip, recent);
  instanceHits.push(now);

  if (hitsByIp.size > 5000) {
    for (const [key, times] of hitsByIp) {
      if (times.every((t) => t <= cutoff)) hitsByIp.delete(key);
    }
  }
  return null;
}

function envInt(name: string, fallback: number, min: number, max: number): number {
  const value = Number.parseInt(process.env[name] ?? "", 10);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}
