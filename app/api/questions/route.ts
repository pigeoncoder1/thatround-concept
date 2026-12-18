/**
 * POST /api/questions: five investor-type-specific questions for a founder's summary.
 * The client sends only validated brief fields. The system prompt is fixed in lib/prompts.ts.
 * GET returns whether live AI is available, for the status badge.
 */
import { connection } from "next/server";
import { generate, liveAiAvailable } from "@/lib/live-ai";
import { QUESTIONS_SYSTEM, questionsPrompt } from "@/lib/prompts";
import { SAMPLE_QUESTIONS } from "@/lib/samples";
import { parseQuestions, type QuestionsResponse } from "@/lib/schema";
import { parseBrief } from "@/lib/validate";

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

  const sample = SAMPLE_QUESTIONS[brief.value.investorType];
  const result = await generate({
    req,
    system: QUESTIONS_SYSTEM,
    prompt: questionsPrompt(brief.value),
    sample: JSON.stringify(sample),
  });

  if (result.mode === "live") {
    const data = parseQuestions(result.text);
    if (data) {
      const response: QuestionsResponse = {
        mode: "live",
        model: result.model,
        truncated: result.truncated,
        data,
      };
      return Response.json(response);
    }
    console.error("[questions] live reply could not be parsed; serving sample");
    const response: QuestionsResponse = {
      mode: "sample",
      reason: "unparseable",
      notice: "Sample output: the live model's reply couldn't be read, so these are pre-written questions.",
      data: sample,
    };
    return Response.json(response);
  }

  const response: QuestionsResponse = {
    mode: "sample",
    reason: result.reason,
    notice: result.notice,
    data: parseQuestions(result.text) ?? sample,
  };
  return Response.json(response);
}

/** Lets the UI show "Live AI" or "Sample mode" before the first request. */
export async function GET(): Promise<Response> {
  await connection();
  return Response.json({ live: liveAiAvailable() });
}
