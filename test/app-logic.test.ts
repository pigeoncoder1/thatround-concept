/**
 * The app's own logic: the in-browser checks, the readiness maths, what the feedback screen may
 * show next to each answer, the prep sheet and the prompt builders. Uses the built-in sample data
 * and the risks from research/thatround.md (questions must differ by investor type; no tax rules
 * stated as fact).
 */
import { describe, expect, it } from "vitest";
import { checkAnswer, splitFigures } from "@/lib/checks";
import { feedbackView, isTransient } from "@/lib/feedback-view";
import { GUARD_GAP, guardPriority } from "@/lib/guard";
import { INVESTOR_TYPES, LENSES, TOPICS, type Topic } from "@/lib/investors";
import { buildPrepSheet } from "@/lib/prep-sheet";
import { FEEDBACK_SYSTEM, PROMPT_BUDGET, QUESTIONS_SYSTEM, feedbackPrompt, questionsPrompt, tagSafe } from "@/lib/prompts";
import { SAMPLE_ANSWERS, SAMPLE_FEEDBACK, SAMPLE_QUESTIONS, isExampleAnswers } from "@/lib/samples";
import {
  CHECKED_NOTICE,
  answerTotal,
  readiness,
  ruleFeedback,
  verdict,
  type FeedbackResponse,
  type FeedbackSet,
} from "@/lib/schema";
import { OWN_ANSWERS, OWN_BRIEF, OWN_QUESTIONS } from "./fixtures";

const example = SAMPLE_FEEDBACK["early-stage-vc"];
const notice = "Sample output: live AI isn't set up for this demo yet.";

const sampleRes = (patch: Partial<Extract<FeedbackResponse, { mode: "sample" }>> = {}): FeedbackResponse => ({
  mode: "sample",
  reason: "no-key",
  notice,
  exampleAnswers: false,
  guarded: [],
  example,
  ...patch,
});

const liveSet: FeedbackSet = {
  answers: TOPICS.map((t) => ({
    topic: t,
    scores: { direct: 2, specific: 2, evidence: 1, lens: 1, concise: 2 },
    gap: `Live gap for ${t}.`,
    fix: `Live fix for ${t}.`,
  })),
  priority: "Live priority.",
};

describe("in-browser checks", () => {
  it("counts words and finds the figures in Crumbcast's traction answer", () => {
    const c = checkAnswer(SAMPLE_ANSWERS.traction);
    expect(c.words).toBe(46);
    expect(c.overTarget).toBe(false);
    expect(c.figures).toEqual(expect.arrayContaining(["31", "£59", "£1.8k", "8", "22%"]));
    expect(c.filler).toEqual([]);
  });

  it("flags filler words and long answers", () => {
    expect(checkAnswer(SAMPLE_ANSWERS["why-now"]).filler).toEqual(expect.arrayContaining(["a lot", "really"]));
    expect(checkAnswer("word ".repeat(71)).overTarget).toBe(true);
    expect(checkAnswer("").words).toBe(0);
  });

  it("splits an answer into figure and text parts that join back to the original", () => {
    for (const answer of [...Object.values(SAMPLE_ANSWERS), ...Object.values(OWN_ANSWERS), "no figures here", ""]) {
      expect(
        splitFigures(answer)
          .map((p) => p.text)
          .join(""),
      ).toBe(answer);
    }
    expect(splitFigures("Raised £400k at a £3.5m cap").filter((p) => p.figure).map((p) => p.text)).toEqual(["£400k", "£3.5m"]);
  });
});

describe("readiness maths", () => {
  it("adds five 0–2 criteria per answer and five answers into a score out of 100", () => {
    expect(answerTotal(liveSet.answers[0].scores)).toBe(8);
    expect(readiness(liveSet)).toBe(80);
    expect(readiness({ answers: TOPICS.map((t) => ruleFeedback(t, "too-short")), priority: "" })).toBe(0);
  });

  it("labels answers strong, needs work or weak", () => {
    expect(verdict(10).label).toBe("Strong");
    expect(verdict(8).label).toBe("Strong");
    expect(verdict(7).label).toBe("Needs work");
    expect(verdict(5).label).toBe("Needs work");
    expect(verdict(4).label).toBe("Weak");
    expect(verdict(0).label).toBe("Weak");
  });

  it.each(INVESTOR_TYPES)("gives Crumbcast's %s sample feedback a sensible, mid-range readiness", (type) => {
    const score = readiness(SAMPLE_FEEDBACK[type]);
    expect(score).toBeGreaterThan(20);
    expect(score).toBeLessThan(80);
  });
});

describe("isExampleAnswers", () => {
  it("is true only for exactly Crumbcast's five example answers", () => {
    expect(isExampleAnswers(SAMPLE_ANSWERS)).toBe(true);
    expect(isExampleAnswers({ ...SAMPLE_ANSWERS, team: `  ${SAMPLE_ANSWERS.team}\n` })).toBe(true);
    expect(isExampleAnswers({ ...SAMPLE_ANSWERS, team: "youre a poo head" })).toBe(false);
    expect(isExampleAnswers({ ...SAMPLE_ANSWERS, team: `${SAMPLE_ANSWERS.team} Also we love it.` })).toBe(false);
    expect(isExampleAnswers(OWN_ANSWERS)).toBe(false);
    expect(isExampleAnswers({})).toBe(false);
  });
});

describe("feedbackView: never attach a sample to the founder's own answers", () => {
  it("shows no scores, no readiness and no priority for the founder's own answers in sample mode", () => {
    const view = feedbackView(sampleRes());
    expect(view.readiness).toBeNull();
    expect(view.priority).toBeNull();
    expect(view.liveUnavailable).toBe(true);
    for (const t of TOPICS) expect(view.answers[t]).toEqual({ kind: "unscored" });
    // The sample is still available, but only for the separate example panel.
    expect(view.examplePanel).toBe(example);
  });

  it("shows only the guard's 0s next to junk answers in sample mode", () => {
    const view = feedbackView(sampleRes({ guarded: [ruleFeedback("team", "abusive")] }));
    expect(view.answers.team).toMatchObject({ kind: "scored", source: "rule", total: 0 });
    for (const t of TOPICS.filter((t) => t !== "team")) expect(view.answers[t].kind).toBe("unscored");
    expect(view.readiness).toBeNull();
    expect(view.priority).toEqual({ text: guardPriority(["team"]), source: "rule" });
  });

  it("shows the sample with the answers when they are exactly Crumbcast's example answers", () => {
    const view = feedbackView(sampleRes({ exampleAnswers: true }));
    expect(view.readiness).toEqual({ value: readiness(example), source: "sample" });
    expect(view.answers.traction).toMatchObject({ kind: "scored", source: "sample" });
    expect(view.examplePanel).toBeNull();
    expect(view.liveUnavailable).toBe(false);
  });

  it("shows live scores, with guarded answers marked as plain-code results", () => {
    const set = { ...liveSet, answers: liveSet.answers.map((a) => (a.topic === "valuation" ? ruleFeedback("valuation", "injection") : a)) };
    const view = feedbackView({ mode: "live", model: "claude-haiku-5-5", data: set });
    expect(view.answers.traction).toMatchObject({ kind: "scored", source: "live", total: 8 });
    expect(view.answers.valuation).toMatchObject({ kind: "scored", source: "rule", total: 0 });
    expect(view.readiness).toEqual({ value: 64, source: "live" });
    expect(view.priority?.source).toBe("rule");
    expect(view.examplePanel).toBeNull();
  });

  it("shows 0/100 from plain code when every answer failed the guard", () => {
    const answers = TOPICS.map((t) => ruleFeedback(t, "too-short"));
    const view = feedbackView({ mode: "checked", notice: CHECKED_NOTICE, data: { answers, priority: guardPriority(TOPICS) } });
    expect(view.readiness).toEqual({ value: 0, source: "rule" });
    expect(TOPICS.every((t) => view.answers[t].kind === "scored")).toBe(true);
  });

  it("offers a retry only when the next attempt could be live", () => {
    expect(["error", "cut-off", "unparseable", "empty", "busy"].every(isTransient)).toBe(true);
    expect(["no-key", "disabled", "rate-limited", "refused"].some(isTransient)).toBe(false);
  });
});

describe("prep sheet", () => {
  const base = {
    company: OWN_BRIEF.company,
    stage: OWN_BRIEF.stage,
    raising: OWN_BRIEF.raising,
    investorType: OWN_BRIEF.investorType,
    questions: { questions: TOPICS.map((t) => ({ topic: t, question: OWN_QUESTIONS[t], why: "Testing." })) },
    questionsMeta: { mode: "live", model: "claude-haiku-5-5" } as const,
    answers: OWN_ANSWERS as Record<Topic, string>,
    date: new Date("2026-12-18T12:00:00Z"),
  };

  it("leaves out every pre-written score and line when the feedback is a sample of someone else's answers", () => {
    const sheet = buildPrepSheet({ ...base, feedback: sampleRes() });
    expect(sheet).toContain("Readiness: not scored");
    expect(sheet).not.toMatch(/\/10/);
    expect(sheet).not.toContain("Fix first");
    for (const a of example.answers) {
      expect(sheet).not.toContain(a.gap);
      expect(sheet).not.toContain(a.fix);
    }
    expect(sheet).not.toContain(example.priority);
    expect(sheet).toContain("Live scoring wasn't available");
    expect(sheet).toContain(OWN_ANSWERS.traction);
    expect(sheet).toContain("Checks: ");
  });

  it("includes live scores, gaps and the date", () => {
    const sheet = buildPrepSheet({ ...base, feedback: { mode: "live", model: "claude-haiku-5-5", data: liveSet } });
    expect(sheet).toContain("Readiness: 80/100");
    expect(sheet).toContain("1. Traction (8/10)");
    expect(sheet).toContain("Live gap for traction.");
    expect(sheet).toContain("Fix first: Live priority.");
    expect(sheet).toContain("Prepared 18 December 2026");
    expect(sheet).toContain("Feedback: Live · Claude Haiku");
    expect(sheet).toContain("Not affiliated with or endorsed by ThatRound.");
  });

  it("marks guard results as plain-code checks", () => {
    const set = { ...liveSet, answers: liveSet.answers.map((a) => (a.topic === "team" ? ruleFeedback("team", "abusive") : a)) };
    const sheet = buildPrepSheet({ ...base, feedback: { mode: "live", model: "claude-haiku-5-5", data: set } });
    expect(sheet).toContain("3. Team (0/10 · plain-code check, no AI)");
    expect(sheet).toContain("Flag: Abusive");
    expect(sheet).toContain(GUARD_GAP);
  });
});

describe("prompts", () => {
  it("states each investor lens in both system prompts, so questions differ by type", () => {
    for (const type of INVESTOR_TYPES) {
      expect(QUESTIONS_SYSTEM).toContain(`## ${type} (${LENSES[type].label})`);
      expect(FEEDBACK_SYSTEM).toContain(LENSES[type].who);
    }
  });

  it("has sample questions that differ across investor types", () => {
    for (const t of TOPICS) {
      const texts = INVESTOR_TYPES.map((type) => SAMPLE_QUESTIONS[type].questions.find((q) => q.topic === t)!.question);
      expect(new Set(texts).size).toBe(INVESTOR_TYPES.length);
    }
  });

  it("tells the model not to state tax rules as fact", () => {
    expect(QUESTIONS_SYSTEM).toMatch(/Don't state tax rules/);
    expect(FEEDBACK_SYSTEM).toMatch(/Don't state tax rules/);
  });

  it("builds a tagged questions prompt with the founder's text escaped", () => {
    const prompt = questionsPrompt({ ...OWN_BRIEF, company: "<b>Ledgerly</b>" });
    expect(prompt).toContain("Company: ‹b›Ledgerly‹/b›");
    expect(prompt).toContain(`<summary>\n${OWN_BRIEF.summary}\n</summary>`);
    expect(tagSafe("a <tag> b")).toBe("a ‹tag› b");
  });

  it("keeps the feedback prompt within budget for any number of answers at their limits", () => {
    const longBrief = { ...OWN_BRIEF, company: "L".repeat(60), raising: "£".repeat(30), summary: "S".repeat(800) };
    for (let n = 1; n <= TOPICS.length; n++) {
      const items = TOPICS.slice(0, n).map((t) => ({ topic: t, question: "Q".repeat(220), answer: "A".repeat(400) }));
      const prompt = feedbackPrompt(longBrief, items);
      expect(prompt.length).toBeLessThanOrEqual(PROMPT_BUDGET);
      expect(prompt.match(/<answer>/g)).toHaveLength(n);
      expect(prompt).toContain("A".repeat(400));
    }
  });

  it("sends the summary whole when there is room", () => {
    const items = TOPICS.map((t) => ({ topic: t, question: OWN_QUESTIONS[t], answer: OWN_ANSWERS[t] }));
    expect(feedbackPrompt(OWN_BRIEF, items)).toContain(OWN_BRIEF.summary);
  });
});
