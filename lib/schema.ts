/**
 * Shapes of the AI outputs and strict parsers for them. The routes parse the model's JSON here,
 * so the UI only ever sees well-formed, length-capped data.
 */
import { CRITERIA, MAX, TOPICS, isTopic, type Criterion, type Topic } from "./investors";

export type Question = { topic: Topic; question: string; why: string };
export type QuestionSet = { questions: Question[] };

export type Scores = Record<Criterion, number>;
export type AnswerFeedback = { topic: Topic; scores: Scores; gap: string; fix: string };
export type FeedbackSet = { answers: AnswerFeedback[]; priority: string };

/** What the routes send back: the AiResult fields plus the parsed data. */
export type AiMeta =
  | { mode: "live"; model: string; truncated: boolean }
  | { mode: "sample"; reason: string; notice: string };

export type QuestionsResponse = AiMeta & { data: QuestionSet };
export type FeedbackResponse = AiMeta & { data: FeedbackSet };

function clean(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** Pull the first JSON object out of a model reply, tolerating code fences or stray prose. */
function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

export function parseQuestions(text: string): QuestionSet | null {
  const raw = extractJson(text) as { questions?: unknown } | null;
  if (!raw || !Array.isArray(raw.questions)) return null;

  const byTopic = new Map<Topic, Question>();
  for (const item of raw.questions as Array<Record<string, unknown>>) {
    if (!item || !isTopic(item.topic) || byTopic.has(item.topic)) continue;
    const question = clean(item.question, MAX.question);
    const why = clean(item.why, MAX.why);
    if (!question || !why) continue;
    byTopic.set(item.topic, { topic: item.topic, question, why });
  }
  if (byTopic.size !== TOPICS.length) return null;
  return { questions: TOPICS.map((t) => byTopic.get(t)!) };
}

function score(value: unknown): number | null {
  const n = typeof value === "string" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  return Math.min(2, Math.max(0, Math.round(n)));
}

export function parseFeedback(text: string): FeedbackSet | null {
  const raw = extractJson(text) as { answers?: unknown; priority?: unknown } | null;
  if (!raw || !Array.isArray(raw.answers)) return null;

  const byTopic = new Map<Topic, AnswerFeedback>();
  for (const item of raw.answers as Array<Record<string, unknown>>) {
    if (!item || !isTopic(item.topic) || byTopic.has(item.topic)) continue;
    const rawScores = item.scores as Record<string, unknown> | undefined;
    if (!rawScores || typeof rawScores !== "object") continue;

    const scores = {} as Scores;
    let ok = true;
    for (const c of CRITERIA) {
      const s = score(rawScores[c]);
      if (s === null) ok = false;
      else scores[c] = s;
    }
    const gap = clean(item.gap, MAX.gap);
    const fix = clean(item.fix, MAX.fix);
    if (!ok || !gap || !fix) continue;
    byTopic.set(item.topic, { topic: item.topic, scores, gap, fix });
  }
  const priority = clean(raw.priority, MAX.priority);
  if (byTopic.size !== TOPICS.length || !priority) return null;
  return { answers: TOPICS.map((t) => byTopic.get(t)!), priority };
}

export function answerTotal(scores: Scores): number {
  return CRITERIA.reduce((sum, c) => sum + scores[c], 0);
}

/** Readiness out of 100: five answers, each out of 10. */
export function readiness(set: FeedbackSet): number {
  const total = set.answers.reduce((sum, a) => sum + answerTotal(a.scores), 0);
  return Math.round((total / (TOPICS.length * CRITERIA.length * 2)) * 100);
}

export function verdict(total: number): { label: string; tone: "good" | "mid" | "low" } {
  if (total >= 8) return { label: "Strong", tone: "good" };
  if (total >= 5) return { label: "Needs work", tone: "mid" };
  return { label: "Weak", tone: "low" };
}
