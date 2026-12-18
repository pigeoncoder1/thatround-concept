/**
 * Tests for lib/live-ai.ts. Copy unchanged into each prototype; they must pass.
 * The module reads its settings when first imported, so each test re-imports it.
 */
import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import { mockClaude } from "./mock-anthropic";

const request = (ip = "203.0.113.1") =>
  new Request("http://localhost/api/test", { method: "POST", headers: { "x-real-ip": ip } });

async function load(env: Record<string, string> = {}) {
  vi.resetModules();
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key"); // a fake value: tests never use a real key
  vi.stubEnv("LIVE_AI", "true");
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  return import("@/lib/live-ai");
}

const call = { system: "Fixed system prompt.", prompt: "Some input.", sample: "SAMPLE" };

describe("generate", () => {
  it("serves the sample when the kill switch is on, without calling the model", async () => {
    const create = mockClaude({ text: "live" });
    const { generate } = await load({ LIVE_AI: "false" });
    const result = await generate({ req: request(), ...call });
    expect(result).toMatchObject({ mode: "sample", reason: "disabled", text: "SAMPLE" });
    expect(create).not.toHaveBeenCalled();
  });

  it("serves the sample when no key is set", async () => {
    const create = mockClaude({ text: "live" });
    const { generate } = await load({ ANTHROPIC_API_KEY: "" });
    const result = await generate({ req: request(), ...call });
    expect(result).toMatchObject({ mode: "sample", reason: "no-key" });
    expect(create).not.toHaveBeenCalled();
  });

  it("returns live text and sends a safe, fixed request", async () => {
    const create = mockClaude({ text: "  Hello from Claude.  " });
    const { generate } = await load();
    const result = await generate({ req: request(), ...call });
    expect(result).toEqual({ mode: "live", text: "Hello from Claude.", model: "claude-haiku-5-5" });

    const args = create.mock.calls[0][0];
    expect(args.model).toBe("claude-haiku-5-5");
    expect(args.system).toBe("Fixed system prompt.");
    expect(args.max_tokens).toBe(800);
    expect(args.thinking).toEqual({ type: "disabled" });
    expect(args.output_config).toEqual({ effort: "low" });
    expect(args.messages).toEqual([{ role: "user", content: "Some input." }]);
  });

  it("clamps maxTokens to 64–1500", async () => {
    const create = mockClaude({ text: "ok" });
    const { generate } = await load();
    await generate({ req: request("203.0.113.2"), ...call, maxTokens: 99_999 });
    await generate({ req: request("203.0.113.3"), ...call, maxTokens: 1 });
    expect(create.mock.calls[0][0].max_tokens).toBe(1500);
    expect(create.mock.calls[1][0].max_tokens).toBe(64);
  });

  it("switches thinking back to adaptive only when AI_THINKING=on", async () => {
    const create = mockClaude({ text: "ok" });
    const { generate } = await load({ AI_THINKING: "on" });
    await generate({ req: request(), ...call });
    expect(create.mock.calls[0][0].thinking).toEqual({ type: "adaptive" });
  });

  it("never shows a reply that was cut off at max_tokens", async () => {
    mockClaude({ text: '{"answers":[{"topic":"tra', stopReason: "max_tokens" });
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const { generate } = await load();
    const result = await generate({ req: request(), ...call });
    expect(result).toMatchObject({ mode: "sample", reason: "cut-off", text: "SAMPLE" });
    expect(errors).toHaveBeenCalledWith(expect.stringContaining("max_tokens"));
  });

  it("falls back on a refusal or an empty reply", async () => {
    mockClaude({ stopReason: "refusal" }, { text: "   " });
    const { generate } = await load();
    expect(await generate({ req: request("203.0.113.4"), ...call })).toMatchObject({ reason: "refused" });
    expect(await generate({ req: request("203.0.113.5"), ...call })).toMatchObject({ reason: "empty" });
  });

  it("falls back on an API failure and logs only the kind of error", async () => {
    mockClaude(new Anthropic.APIConnectionError({ message: "network down" }));
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const { generate } = await load();
    const result = await generate({ req: request(), ...call, prompt: "SECRET USER TEXT" });
    expect(result).toMatchObject({ mode: "sample", reason: "error" });
    const logged = errors.mock.calls.flat().join(" ");
    expect(logged).toContain("could not reach");
    expect(logged).not.toContain("SECRET USER TEXT");
    expect(logged).not.toContain("test-key");
  });

  it("rate-limits per IP", async () => {
    mockClaude({ text: "ok" });
    const { generate } = await load({ AI_RATE_LIMIT_PER_HOUR: "2" });
    const ip = "198.51.100.7";
    expect((await generate({ req: request(ip), ...call })).mode).toBe("live");
    expect((await generate({ req: request(ip), ...call })).mode).toBe("live");
    expect(await generate({ req: request(ip), ...call })).toMatchObject({ reason: "rate-limited" });
    expect((await generate({ req: request("198.51.100.8"), ...call })).mode).toBe("live");
  });

  it("cuts over-long input to AI_MAX_INPUT_CHARS", async () => {
    const create = mockClaude({ text: "ok" });
    const { generate } = await load({ AI_MAX_INPUT_CHARS: "100" });
    await generate({ req: request(), ...call, prompt: "x".repeat(5000) });
    expect(create.mock.calls[0][0].messages[0].content).toHaveLength(100);
  });
});

describe("liveAiAvailable", () => {
  it("is true only with a key and the kill switch off", async () => {
    expect((await load()).liveAiAvailable()).toBe(true);
    expect((await load({ LIVE_AI: "false" })).liveAiAvailable()).toBe(false);
    expect((await load({ ANTHROPIC_API_KEY: "" })).liveAiAvailable()).toBe(false);
  });
});
