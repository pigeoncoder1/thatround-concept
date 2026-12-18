/**
 * Shapes of the AI outputs and the parsers for them. The routes parse the model's JSON here, so
 * the UI only ever sees well-formed, length-capped data. The parsers are strict about scores
 * (every requested topic needs all five, each 0–2) and forgiving about wording and layout
 * (code fences, stray quotes, topic labels, a blank gap), because a readable reply should never
 * be thrown away over a slip that doesn't change what it says.
 */
import { GUARD_FIX, GUARD_GAP, type GuardFlag } from "./guard";
import { CRITERIA, MAX, TOPICS, TOPIC_LABELS, type Criterion, type Topic } from "./investors";

export type Question = { topic: Topic; question: string; why: string };
export type QuestionSet = { questions: Question[] };

export type Scores = Record<Criterion, number>;
/** `flag` is set when the plain-code guard scored the answer, not the model. */
export type AnswerFeedback = { topic: Topic; scores: Scores; gap: string; fix: string; flag?: GuardFlag };
export type FeedbackSet = { answers: AnswerFeedback[]; priority: string };

export type QuestionsMeta = { mode: "live"; model: string } | { mode: "sample"; reason: string; notice: string };
export type QuestionsResponse = QuestionsMeta & { data: QuestionSet };

/**
 * - live: the model judged every answer that passed the guard; guarded answers carry `flag`.
 * - checked: every answer failed the guard, so the model was never called.
 * - sample: no live judgement. `guarded` holds the plain-code results for the founder's own
 *   answers; `example` is pre-written feedback on Crumbcast's example answers, which the UI
 *   only attaches to answers when `exampleAnswers` is true.
 */
export type FeedbackResponse =
  | { mode: "live"; model: string; data: FeedbackSet }
  | { mode: "checked"; notice: string; data: FeedbackSet }
  | {
      mode: "sample";
      reason: string;
      notice: string;
      exampleAnswers: boolean;
      guarded: AnswerFeedback[];
      example: FeedbackSet;
    };

/** Anything the shared AI label can describe. */
export type AiMeta = QuestionsMeta | { mode: "checked"; notice: string };

export const UNPARSEABLE_NOTICE = "Sample output: the live model's reply couldn't be read.";
export const CHECKED_NOTICE = "Not sent to the AI: every answer was too short or off-topic to judge.";

function clean(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  Boolean(v) && typeof v === "object" && !Array.isArray(v);

/** A quote closes a JSON string only if what follows could come after a string. */
const CLOSES_STRING = /\s*(?:$|[:}\]]|,\s*["{[\]}])/y;

/**
 * Best-effort repair of the two slips models make inside JSON strings: an unescaped double
 * quote (`"fix":"Say "14 firms" first"`) and a raw line break. Used only when JSON.parse fails,
 * and the result still has to pass the strict checks below.
 */
export function repairJson(src: string): string {
  let out = "";
  let inString = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (!inString) {
      if (ch === '"') inString = true;
      out += ch;
    } else if (ch === "\\") {
      out += ch + (src[i + 1] ?? "");
      i++;
    } else if (ch === '"') {
      CLOSES_STRING.lastIndex = i + 1;
      if (CLOSES_STRING.test(src)) {
        inString = false;
        out += ch;
      } else {
        out += '\\"';
      }
    } else if (ch === "\n") {
      out += "\\n";
    } else if (ch === "\t") {
      out += "\\t";
    } else if (ch !== "\r") {
      out += ch;
    }
  }
  return out;
}

function parseObject(candidate: string): Record<string, unknown> | null {
  for (const attempt of [candidate, repairJson(candidate)]) {
    try {
      const value: unknown = JSON.parse(attempt);
      if (isObject(value)) return value;
    } catch {
      // try the repaired text, then give up on this candidate
    }
  }
  return null;
}

/**
 * Every complete JSON object in a model reply, outermost first, tolerating code fences or prose
 * around them. Braces inside strings are skipped. An incomplete object is never returned.
 */
export function jsonObjects(text: string): Array<Record<string, unknown>> {
  const candidates: string[] = [];
  for (let start = text.indexOf("{"); start !== -1; start = text.indexOf("{", start + 1)) {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === '"') inString = false;
      } else if (ch === '"') {
        inString = true;
      } else if (ch === "{") {
        depth++;
      } else if (ch === "}" && --depth === 0) {
        candidates.push(text.slice(start, i + 1));
        break;
      }
    }
  }
  // An odd number of stray quotes can hide the closing brace from the scan above.
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first !== -1 && last > first) candidates.push(text.slice(first, last + 1));

  return candidates.flatMap<Record<string, unknown>>((candidate) => {
    const value = parseObject(candidate);
    return value ? [value] : [];
  });
}

/** The first complete JSON object in a model reply, or null. */
export function extractJson(text: string): Record<string, unknown> | null {
  return jsonObjects(text)[0] ?? null;
}

/** The first object in the reply that `parse` accepts: a stray example object can't block the real one. */
function firstParsed<T>(text: string, parse: (raw: Record<string, unknown>) => T | null): T | null {
  for (const raw of jsonObjects(text)) {
    const value = parse(raw);
    if (value) return value;
  }
  return null;
}

const TOPIC_ALIASES: Record<string, Topic> = {
  traction: "traction",
  whynow: "why-now",
  team: "team",
  valuation: "valuation",
  valuationterms: "valuation",
  valuationandterms: "valuation",
  useoffunds: "use-of-funds",
};

/** "traction", "Why now", "use_of_funds" and "Valuation & terms" all map to their topic id. */
export function normaliseTopic(value: unknown): Topic | null {
  if (typeof value !== "string") return null;
  return TOPIC_ALIASES[value.toLowerCase().replace(/[^a-z]/g, "")] ?? null;
}

/**
 * Match reply entries to the requested topics: by topic name first, then, for entries with no
 * recognisable topic, by position among the topics still missing.
 */
function byRequestedTopic<T extends Record<string, unknown>>(entries: T[], topics: readonly Topic[]): Map<Topic, T> {
  const wanted = new Set<Topic>(topics);
  const matched = new Map<Topic, T>();
  const unnamed: T[] = [];
  for (const entry of entries) {
    const topic = normaliseTopic(entry.topic);
    if (topic === null) unnamed.push(entry);
    else if (wanted.has(topic) && !matched.has(topic)) matched.set(topic, entry);
  }
  const missing = topics.filter((t) => !matched.has(t));
  if (unnamed.length === missing.length) missing.forEach((t, i) => matched.set(t, unnamed[i]));
  return matched;
}

export function parseQuestions(text: string): QuestionSet | null {
  return firstParsed(text, questionsFrom);
}

function questionsFrom(raw: Record<string, unknown>): QuestionSet | null {
  if (!Array.isArray(raw.questions)) return null;

  const entries = (raw.questions as unknown[]).filter(isObject);
  const questions: Question[] = [];
  const matched = byRequestedTopic(entries, TOPICS);
  for (const topic of TOPICS) {
    const item = matched.get(topic);
    const question = clean(item?.question, MAX.question);
    const why = clean(item?.why, MAX.why);
    if (!question || !why) return null;
    questions.push({ topic, question, why });
  }
  return { questions };
}

/** 2, "2", "2/2" and 1.6 all read as a score; anything else is null. Clamped to 0–2. */
function score(value: unknown): number | null {
  const n = typeof value === "string" ? Number(/^\s*(-?\d+(?:\.\d+)?)\s*(?:\/\s*2)?\s*$/.exec(value)?.[1] ?? NaN) : value;
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  return Math.min(2, Math.max(0, Math.round(n)));
}

const CRITERION_ALIASES: Record<string, Criterion> = {
  direct: "direct",
  directness: "direct",
  specific: "specific",
  specificity: "specific",
  evidence: "evidence",
  lens: "lens",
  investorlens: "lens",
  concise: "concise",
  conciseness: "concise",
  concision: "concise",
};

/** All five criteria, from `scores` (or flat on the item); each may be 2, "2" or {"score": 2}. */
function readScores(item: Record<string, unknown>): Scores | null {
  const source = isObject(item.scores) ? item.scores : isObject(item.score) ? item.score : item;
  const found: Partial<Scores> = {};
  for (const [key, value] of Object.entries(source)) {
    const criterion = CRITERION_ALIASES[key.toLowerCase().replace(/[^a-z]/g, "")];
    if (!criterion || criterion in found) continue;
    const s = score(isObject(value) ? (value.score ?? value.value) : value);
    if (s !== null) found[criterion] = s;
  }
  return CRITERIA.every((c) => c in found) ? (found as Scores) : null;
}

/** Shown when the judge scored an answer but left a line blank (it happens on strong answers). */
export const NO_GAP = "The judge didn't name a gap for this answer.";
export const NO_FIX = "The judge didn't suggest a change.";

/**
 * Parse the judge's reply for exactly `topics` (the answers that were sent to the model), in that
 * order. Feedback for any other topic is ignored. The scores are strict: null unless every
 * requested topic has all five. The wording is forgiving: a blank gap or fix gets a neutral line,
 * and a missing priority is taken from the weakest answer's fix.
 */
export function parseFeedback(text: string, topics: readonly Topic[] = TOPICS): FeedbackSet | null {
  return firstParsed(text, (raw) => feedbackFrom(raw, topics));
}

function feedbackFrom(raw: Record<string, unknown>, topics: readonly Topic[]): FeedbackSet | null {
  if (topics.length === 0) return null;
  // Usually {"answers":[...],"priority":"..."}; sometimes wrapped in one more object.
  let container = raw;
  let list: unknown = raw.answers;
  if (list === undefined && Object.keys(raw).length === 1) {
    const only = Object.values(raw)[0];
    if (isObject(only) && "answers" in only) {
      container = only;
      list = only.answers;
    } else {
      list = only;
    }
  }
  const entries = Array.isArray(list)
    ? list.filter(isObject)
    : isObject(list)
      ? Object.entries(list).flatMap(([key, value]) => (isObject(value) ? [{ topic: key, ...value }] : []))
      : null;
  if (!entries) return null;

  const matched = byRequestedTopic(entries, topics);
  const answers: AnswerFeedback[] = [];
  for (const topic of topics) {
    const item = matched.get(topic);
    const scores = item ? readScores(item) : null;
    if (!item || !scores) return null;
    answers.push({
      topic,
      scores,
      gap: clean(item.gap, MAX.gap) ?? NO_GAP,
      fix: clean(item.fix, MAX.fix) ?? NO_FIX,
    });
  }

  let priority = clean(container.priority, MAX.priority);
  if (!priority) {
    const weakest = answers.reduce((low, a) => (answerTotal(a.scores) < answerTotal(low.scores) ? a : low));
    priority = clean(`Start with ${TOPIC_LABELS[weakest.topic].toLowerCase()}: ${weakest.fix}`, MAX.priority)!;
  }
  return { answers, priority };
}

/** The plain-code result for an answer that failed the guard: 0 on every criterion. */
export function ruleFeedback(topic: Topic, flag: GuardFlag): AnswerFeedback {
  const scores = Object.fromEntries(CRITERIA.map((c) => [c, 0])) as Scores;
  return { topic, scores, gap: GUARD_GAP, fix: GUARD_FIX, flag };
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
