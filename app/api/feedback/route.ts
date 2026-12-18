/**
 * POST /api/feedback: scores five answers against the rubric, as the chosen investor type.
 * The client sends only the validated brief, the five questions and the five answers.
 * The system prompt and rubric are fixed in lib/prompts.ts and lib/investors.ts.
 *
 * Red-team rules, enforced here in plain code:
 * - An answer that fails the guard (too short, abusive, nonsense, off-topic, or an instruction to
 *   the AI) scores 0 on every criterion. It is never sent to the model, so nothing the model
 *   returns can raise it. If all five fail, the model isn't called at all.
 * - Pre-written sample feedback is returned separately (`example`), never as the founder's scores.
 */
import { guardAnswer, guardPriority } from "@/lib/guard";
import { generate } from "@/lib/live-ai";
import { FEEDBACK_MAX_TOKENS, FEEDBACK_SYSTEM, feedbackPrompt } from "@/lib/prompts";
import { SAMPLE_FEEDBACK, isExampleAnswers } from "@/lib/samples";
import {
  CHECKED_NOTICE,
  UNPARSEABLE_NOTICE,
  parseFeedback,
  ruleFeedback,
  type AnswerFeedback,
  type FeedbackResponse,
} from "@/lib/schema";
import { briefProblem, parseBrief, parseItems } from "@/lib/validate";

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
  const problem = briefProblem(brief.value);
  if (problem) return Response.json({ error: problem }, { status: 422 });

  const context = (question: string) => `${question}\n${brief.value.company}\n${brief.value.summary}`;
  const guarded = new Map<string, AnswerFeedback>();
  for (const item of items.value) {
    const flag = guardAnswer(item.answer, context(item.question));
    if (flag) guarded.set(item.topic, ruleFeedback(item.topic, flag));
  }
  const passing = items.value.filter((item) => !guarded.has(item.topic));
  const guardedList = items.value.flatMap((item) => guarded.get(item.topic) ?? []);

  if (passing.length === 0) {
    const response: FeedbackResponse = {
      mode: "checked",
      notice: CHECKED_NOTICE,
      data: { answers: guardedList, priority: guardPriority(guardedList.map((a) => a.topic)) },
    };
    return Response.json(response);
  }

  const example = SAMPLE_FEEDBACK[brief.value.investorType];
  const answers = Object.fromEntries(items.value.map((item) => [item.topic, item.answer]));
  const sampleResponse = (reason: string, notice: string): FeedbackResponse => ({
    mode: "sample",
    reason,
    notice,
    exampleAnswers: isExampleAnswers(answers),
    guarded: guardedList,
    example,
  });

  const result = await generate({
    req,
    system: FEEDBACK_SYSTEM,
    prompt: feedbackPrompt(brief.value, passing),
    sample: JSON.stringify(example),
    maxTokens: FEEDBACK_MAX_TOKENS,
  });

  if (result.mode === "sample") return Response.json(sampleResponse(result.reason, result.notice));

  const judged = parseFeedback(
    result.text,
    passing.map((item) => item.topic),
  );
  if (!judged) {
    console.error("[feedback] live reply could not be parsed; serving sample");
    return Response.json(sampleResponse("unparseable", UNPARSEABLE_NOTICE));
  }

  const byTopic = new Map(judged.answers.map((a) => [a.topic, a]));
  const response: FeedbackResponse = {
    mode: "live",
    model: result.model,
    data: {
      // The guard's 0s replace anything the model said about those topics.
      answers: items.value.map((item) => guarded.get(item.topic) ?? byTopic.get(item.topic)!),
      priority: guarded.size ? guardPriority(guardedList.map((a) => a.topic)) : judged.priority,
    },
  };
  return Response.json(response);
}
