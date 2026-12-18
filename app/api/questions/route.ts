/**
 * POST /api/questions: five investor-type-specific questions for a founder's summary.
 * The client sends only validated brief fields. The system prompt is fixed in lib/prompts.ts.
 * A low-effort summary gets a 422 from plain code, without calling the model.
 * GET returns whether live AI is available, for the status badge.
 */
import { connection } from "next/server";
import { generate, liveAiAvailable } from "@/lib/live-ai";
import { QUESTIONS_MAX_TOKENS, QUESTIONS_SYSTEM, questionsPrompt } from "@/lib/prompts";
import { SAMPLE_QUESTIONS } from "@/lib/samples";
import { UNPARSEABLE_NOTICE, parseQuestions, type QuestionsResponse } from "@/lib/schema";
import { briefProblem, parseBrief } from "@/lib/validate";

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
  const problem = briefProblem(brief.value);
  if (problem) return Response.json({ error: problem }, { status: 422 });

  const sample = SAMPLE_QUESTIONS[brief.value.investorType];
  const result = await generate({
    req,
    system: QUESTIONS_SYSTEM,
    prompt: questionsPrompt(brief.value),
    sample: JSON.stringify(sample),
    maxTokens: QUESTIONS_MAX_TOKENS,
  });

  let response: QuestionsResponse;
  if (result.mode === "live") {
    const data = parseQuestions(result.text);
    if (data) {
      response = { mode: "live", model: result.model, data };
    } else {
      console.error("[questions] live reply could not be parsed; serving sample");
      response = { mode: "sample", reason: "unparseable", notice: UNPARSEABLE_NOTICE, data: sample };
    }
  } else {
    response = { mode: "sample", reason: result.reason, notice: result.notice, data: sample };
  }
  return Response.json(response);
}

/** Lets the UI show "Live AI" or "Sample mode" before the first request. */
export async function GET(): Promise<Response> {
  await connection(); // check on every request, not once at build time
  return Response.json({ live: liveAiAvailable() });
}
