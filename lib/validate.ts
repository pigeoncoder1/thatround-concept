/**
 * Request validation for the AI routes. Anything outside these types and lengths gets a 400,
 * so the routes can't be used as an open proxy to the model.
 */
import "server-only";
import { MAX, MIN_SUMMARY_WORDS, TOPICS, isInvestorType, isStage, isTopic, wordCount } from "./investors";
import type { AnswerItem, Brief } from "./prompts";

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

function optionalText(v: unknown, max: number): string | null {
  if (v === undefined || v === null) return "";
  if (typeof v !== "string" || v.length > max) return null;
  return v.replace(/\s+/g, " ").trim();
}

export function parseBrief(body: unknown): Result<Brief> {
  const b = (body ?? {}) as Record<string, unknown>;

  if (typeof b.summary !== "string" || !b.summary.trim() || b.summary.length > MAX.summary) {
    return { ok: false, error: `"summary" must be text of up to ${MAX.summary} characters.` };
  }
  const summary = b.summary.trim();
  if (wordCount(summary) < MIN_SUMMARY_WORDS) {
    return { ok: false, error: `"summary" needs at least ${MIN_SUMMARY_WORDS} words.` };
  }
  if (!isInvestorType(b.investorType)) {
    return { ok: false, error: '"investorType" must be one of the four investor types.' };
  }
  if (!isStage(b.stage)) {
    return { ok: false, error: '"stage" must be pre-seed, seed or bridge.' };
  }
  const company = optionalText(b.company, MAX.company);
  if (company === null) return { ok: false, error: `"company" must be up to ${MAX.company} characters.` };
  const raising = optionalText(b.raising, MAX.raising);
  if (raising === null) return { ok: false, error: `"raising" must be up to ${MAX.raising} characters.` };

  return {
    ok: true,
    value: { summary, company, raising, stage: b.stage, investorType: b.investorType },
  };
}

export function parseItems(body: unknown): Result<AnswerItem[]> {
  const raw = (body as { items?: unknown } | null)?.items;
  if (!Array.isArray(raw) || raw.length !== TOPICS.length) {
    return { ok: false, error: `"items" must be a list of ${TOPICS.length} answers.` };
  }
  const items: AnswerItem[] = [];
  for (const [i, entry] of raw.entries()) {
    const item = (entry ?? {}) as Record<string, unknown>;
    if (!isTopic(item.topic) || item.topic !== TOPICS[i]) {
      return { ok: false, error: `Item ${i + 1} must have topic "${TOPICS[i]}".` };
    }
    if (typeof item.question !== "string" || !item.question.trim() || item.question.length > MAX.question) {
      return { ok: false, error: `Item ${i + 1}: "question" must be text of up to ${MAX.question} characters.` };
    }
    if (typeof item.answer !== "string" || !item.answer.trim() || item.answer.length > MAX.answer) {
      return { ok: false, error: `Item ${i + 1}: "answer" must be text of 1–${MAX.answer} characters.` };
    }
    items.push({
      topic: item.topic,
      question: item.question.replace(/\s+/g, " ").trim(),
      answer: item.answer.replace(/\s+/g, " ").trim(),
    });
  }
  return { ok: true, value: items };
}
