/**
 * Fake Claude replies for tests, so the live code path runs without a key or network.
 *
 *   const create = mockClaude({ text: '{"answers":[...]}' });          // a normal reply
 *   mockClaude({ text: '{"answers":[{"to', stopReason: "max_tokens" }); // cut off
 *   mockClaude({ stopReason: "refusal" });                             // declined
 *   mockClaude(new Anthropic.APIConnectionError({ message: "down" }));  // network failure
 *   expect(create.mock.calls[0][0].system).toBe(SYSTEM);                // inspect the request
 *
 * Pass several replies to answer successive calls in order; the last one repeats.
 * Each test also needs a fake key: vi.stubEnv("ANTHROPIC_API_KEY", "test-key").
 */
import Anthropic from "@anthropic-ai/sdk";
import { vi } from "vitest";

export type FakeReply = {
  text?: string;
  stopReason?: "end_turn" | "max_tokens" | "refusal";
};

export function fakeMessage({ text = "", stopReason = "end_turn" }: FakeReply) {
  return {
    id: "msg_test",
    type: "message",
    role: "assistant",
    model: "claude-haiku-5-5",
    content: text ? [{ type: "text", text, citations: null }] : [],
    stop_reason: stopReason,
    stop_sequence: null,
    usage: { input_tokens: 10, output_tokens: 10 },
  };
}

/** The request each call received, typed loosely for assertions. */
export type CreateArgs = {
  model: string;
  max_tokens: number;
  system: string;
  thinking?: { type: string };
  output_config?: { effort?: string };
  messages: Array<{ role: string; content: string }>;
};

export function mockClaude(...replies: Array<FakeReply | Error>) {
  let call = 0;
  const spy = vi.spyOn(Anthropic.Messages.prototype, "create");
  spy.mockImplementation((async () => {
    const reply = replies[Math.min(call++, replies.length - 1)];
    if (reply instanceof Error) throw reply;
    return fakeMessage(reply);
  }) as never);
  return spy as unknown as { mock: { calls: Array<[CreateArgs]> } } & typeof spy;
}
