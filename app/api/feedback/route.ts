/**
 * POST /api/feedback: scores five answers against the rubric, as the chosen investor type.
 * The client sends only the validated brief, the five questions and the five answers.
 * The system prompt and rubric are fixed in lib/prompts.ts and lib/investors.ts.
 */
import { generate } from "@/lib/live-ai";
import { FEEDBACK_SYSTEM, feedbackPrompt } from "@/lib/prompts";
import { SAMPLE_FEEDBACK } from "@/lib/samples";
import { parseFeedback, type FeedbackResponse } from "@/lib/schema";
import { parseBrief, parseItems } from "@/lib/validate";

export const maxDuration = 60;

export async function POST(req: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Send JSON." }, { status: 400 });
  }

  const brief = parseBrief(body);
  if (!brief.ok) return Response.json({ error: brief.error }, { status: 400 });
  const items = parseItems(body);
  if (!items.ok) return Response.json({ error: items.error }, { status: 400 });

  const sample = SAMPLE_FEEDBACK[brief.value.investorType];
  const result = await generate({
    req,
    system: FEEDBACK_SYSTEM,
    prompt: feedbackPrompt(brief.value, items.value),
    sample: JSON.stringify(sample),
  });

  if (result.mode === "live") {
    const data = parseFeedback(result.text);
    if (data) {
      const response: FeedbackResponse = {
        mode: "live",
        model: result.model,
        truncated: result.truncated,
        data,
      };
      return Response.json(response);
    }
    console.error("[feedback] live reply could not be parsed; serving sample");
    const response: FeedbackResponse = {
      mode: "sample",
      reason: "unparseable",
      notice: "Sample output: the live model's reply couldn't be read, so this is pre-written feedback.",
      data: sample,
    };
    return Response.json(response);
  }

  const response: FeedbackResponse = {
    mode: "sample",
    reason: result.reason,
    notice: result.notice,
    data: parseFeedback(result.text) ?? sample,
  };
  return Response.json(response);
}
