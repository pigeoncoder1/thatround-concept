/**
 * The parsers that turn a model reply into data the UI can trust. Anything not well-formed gives
 * null, and the route then falls back to the labelled sample: never half an answer.
 */
import { describe, expect, it } from "vitest";
import { GUARD_FIX, GUARD_GAP } from "@/lib/guard";
import { CRITERIA, INVESTOR_TYPES, MAX, TOPICS } from "@/lib/investors";
import { SAMPLE_FEEDBACK, SAMPLE_QUESTIONS } from "@/lib/samples";
import { NO_FIX, NO_GAP, extractJson, parseFeedback, parseQuestions, repairJson, ruleFeedback } from "@/lib/schema";
import { QUESTIONS_REPLY, judgeReply } from "./fixtures";

const FEEDBACK = judgeReply({ traction: 2, "why-now": 1, team: 0, valuation: 1, "use-of-funds": 2 });

/** The same entries with their topic fields removed. */
function unnamed(entries: Array<Record<string, unknown>>) {
  return entries.map((entry) => {
    const copy = { ...entry };
    delete copy.topic;
    return copy;
  });
}

describe("extractJson", () => {
  it("finds the object inside a code fence or prose", () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('Sure! Here it is: {"a":{"b":2}} Let me know.')).toEqual({ a: { b: 2 } });
  });

  it("skips braces inside strings and stray braces before the object", () => {
    expect(extractJson('Use {curly} braces? {"gap":"Say {this} plainly","n":1}')).toEqual({
      gap: "Say {this} plainly",
      n: 1,
    });
  });

  it("repairs stray quotes only when JSON.parse fails, and leaves valid JSON alone", () => {
    const valid = '{"gap":"Say \\"14 firms\\" first","n":1}';
    expect(repairJson(valid)).toBe(valid);
    expect(extractJson('{"gap":"Say "14 firms" first","n":1}')).toEqual({ gap: 'Say "14 firms" first', n: 1 });
  });

  it("gives null for incomplete, cut-off or missing JSON", () => {
    expect(extractJson('{"answers":[{"topic":"traction","scores":{"direct":2')).toBeNull();
    expect(extractJson("No JSON here.")).toBeNull();
    expect(extractJson("")).toBeNull();
    expect(extractJson("[1,2,3]")).toBeNull();
  });
});

describe("parseQuestions", () => {
  it("reads a clean reply, a fenced reply and a prose-wrapped reply", () => {
    for (const text of [
      QUESTIONS_REPLY,
      "```json\n" + QUESTIONS_REPLY + "\n```",
      "```\n" + QUESTIONS_REPLY + "\n```",
      `Here are five questions an early-stage VC would ask:\n\n${QUESTIONS_REPLY}\n\nGood luck!`,
    ]) {
      const set = parseQuestions(text);
      expect(set?.questions.map((q) => q.topic)).toEqual([...TOPICS]);
    }
  });

  it("puts topics in order and keeps the first of any duplicate", () => {
    const qs = JSON.parse(QUESTIONS_REPLY).questions;
    const shuffled = [qs[4], qs[2], { ...qs[0], question: "First traction?" }, qs[1], qs[3], { ...qs[0], question: "Duplicate" }];
    const set = parseQuestions(JSON.stringify({ questions: shuffled }));
    expect(set?.questions.map((q) => q.topic)).toEqual([...TOPICS]);
    expect(set?.questions[0].question).toBe("First traction?");
  });

  it("caps over-long text with an ellipsis", () => {
    const qs = JSON.parse(QUESTIONS_REPLY).questions;
    qs[0].question = "Why ".repeat(100);
    const set = parseQuestions(JSON.stringify({ questions: qs }));
    expect(set?.questions[0].question.length).toBeLessThanOrEqual(MAX.question);
    expect(set?.questions[0].question.endsWith("…")).toBe(true);
  });

  it("matches topic labels, and an unnamed entry by position when exactly one topic is missing", () => {
    const labelled = QUESTIONS_REPLY.replace('"why-now"', '"Why now"').replace('"use-of-funds"', '"Use of funds"');
    expect(parseQuestions(labelled)?.questions.map((q) => q.topic)).toEqual([...TOPICS]);
    const unnamed = parseQuestions(QUESTIONS_REPLY.replace('"traction"', '"Q1"'));
    expect(unnamed?.questions[0].topic).toBe("traction");
    expect(unnamed?.questions[0].question).toContain("traction");
  });

  it.each([
    ["incomplete JSON", QUESTIONS_REPLY.slice(0, 200)],
    ["a reply cut off mid-string", QUESTIONS_REPLY.slice(0, QUESTIONS_REPLY.length - 20)],
    ["a missing topic", JSON.stringify({ questions: JSON.parse(QUESTIONS_REPLY).questions.slice(1) })],
    [
      "two unknown topics for one gap",
      JSON.stringify({
        questions: [
          ...JSON.parse(QUESTIONS_REPLY.replace('"traction"', '"vibes"')).questions,
          { topic: "bonus", question: "One more?", why: "Extra." },
        ],
      }),
    ],
    ["an empty question", QUESTIONS_REPLY.replace(/"question":"[^"]*"/, '"question":"  "')],
    ["the wrong shape", JSON.stringify({ items: [] })],
    ["prose only", "Traction, why now, team, valuation and use of funds."],
  ])("gives null for %s", (_label, text) => {
    expect(parseQuestions(text)).toBeNull();
  });

  it.each(INVESTOR_TYPES)("round-trips the %s sample questions", (type) => {
    expect(parseQuestions(JSON.stringify(SAMPLE_QUESTIONS[type]))).toEqual(SAMPLE_QUESTIONS[type]);
  });
});

describe("parseFeedback", () => {
  it("reads a clean reply, a fenced reply and a prose-wrapped reply", () => {
    for (const text of [FEEDBACK, "```json\n" + FEEDBACK + "\n```", `My scores:\n${FEEDBACK}\nThat's all.`]) {
      const set = parseFeedback(text);
      expect(set?.answers.map((a) => a.topic)).toEqual([...TOPICS]);
      expect(set?.answers[2].scores).toEqual({ direct: 0, specific: 0, evidence: 0, lens: 0, concise: 0 });
    }
  });

  it("reads exactly the requested topics, in order, ignoring feedback on others", () => {
    const set = parseFeedback(FEEDBACK, ["valuation", "traction"]);
    expect(set?.answers.map((a) => a.topic)).toEqual(["valuation", "traction"]);
    expect(parseFeedback(judgeReply(2, ["traction"]), ["traction", "team"])).toBeNull();
  });

  it("rounds and clamps scores, and accepts numeric strings", () => {
    const reply = JSON.parse(FEEDBACK);
    reply.answers[0].scores = { direct: 3, specific: -2, evidence: "1", lens: 1.6, concise: 0.4 };
    expect(parseFeedback(JSON.stringify(reply))?.answers[0].scores).toEqual({
      direct: 2,
      specific: 0,
      evidence: 1,
      lens: 2,
      concise: 0,
    });
  });

  it.each([
    ["incomplete JSON", FEEDBACK.slice(0, 300)],
    ["a reply cut off at max_tokens", FEEDBACK.slice(0, FEEDBACK.length - 40)],
    ["a missing criterion", FEEDBACK.replace('"lens":2,', "")],
    ["a non-numeric score", FEEDBACK.replace('"direct":2', '"direct":"high"')],
    ["an empty score string", FEEDBACK.replace('"direct":2', '"direct":""')],
    ["a missing topic", JSON.stringify({ ...JSON.parse(FEEDBACK), answers: JSON.parse(FEEDBACK).answers.slice(0, 4) })],
    ["six unnamed entries for five topics", JSON.stringify({ answers: unnamed([...JSON.parse(FEEDBACK).answers, JSON.parse(FEEDBACK).answers[0]]), priority: "p" })],
    ["the wrong shape", JSON.stringify({ feedback: "Good answers overall." })],
    ["scores with no answers", JSON.stringify({ scores: { direct: 2 }, priority: "p" })],
  ])("gives null for %s", (_label, text) => {
    expect(parseFeedback(text)).toBeNull();
  });

  describe("forgives slips in the wording, never in the scores", () => {
    it("repairs unescaped double quotes and raw line breaks inside strings", () => {
      const text = FEEDBACK.replace(
        '"fix":"Add one concrete figure about traction."',
        '"fix":"Open with "14 firms, zero churn" and then\nadd NRR."',
      );
      expect(() => JSON.parse(text)).toThrow();
      const set = parseFeedback(text);
      expect(set?.answers[0].fix).toBe('Open with "14 firms, zero churn" and then add NRR.');
      expect(set?.answers[0].scores.direct).toBe(2);
    });

    it("fills a blank or missing gap or fix with a neutral line, keeping the scores", () => {
      const reply = JSON.parse(FEEDBACK);
      reply.answers[0].gap = "";
      delete reply.answers[1].fix;
      reply.answers[4].gap = null;
      const set = parseFeedback(JSON.stringify(reply));
      expect(set?.answers[0].gap).toBe(NO_GAP);
      expect(set?.answers[1].fix).toBe(NO_FIX);
      expect(set?.answers[4].gap).toBe(NO_GAP);
      expect(set?.answers[0].scores).toEqual(JSON.parse(FEEDBACK).answers[0].scores);
    });

    it("takes a missing priority from the weakest answer's fix", () => {
      const set = parseFeedback(JSON.stringify({ answers: JSON.parse(FEEDBACK).answers }));
      expect(set?.priority).toBe("Start with team: Add one concrete figure about team.");
    });

    it("matches topic labels instead of ids", () => {
      const text = FEEDBACK.replace('"why-now"', '"Why now"')
        .replace('"valuation"', '"Valuation & terms"')
        .replace('"use-of-funds"', '"use_of_funds"');
      expect(parseFeedback(text)?.answers.map((a) => a.topic)).toEqual([...TOPICS]);
    });

    it("reads answers keyed by topic, or wrapped in another object", () => {
      const reply = JSON.parse(FEEDBACK);
      const keyed = Object.fromEntries(reply.answers.map(({ topic, ...rest }: { topic: string }) => [topic, rest]));
      expect(parseFeedback(JSON.stringify({ answers: keyed, priority: reply.priority }))?.answers).toHaveLength(5);
      expect(parseFeedback(JSON.stringify({ feedback: reply }))?.priority).toBe(reply.priority);
    });

    it("matches unnamed entries by position when the counts agree", () => {
      const reply = JSON.parse(judgeReply({ traction: 2, team: 0 }, ["traction", "team"]));
      for (const a of reply.answers) delete a.topic;
      const set = parseFeedback(JSON.stringify(reply), ["traction", "team"]);
      expect(set?.answers.map((a) => [a.topic, a.scores.direct])).toEqual([
        ["traction", 2],
        ["team", 0],
      ]);
    });

    it('reads scores written as "2/2", and rejects other scales', () => {
      const reply = JSON.parse(FEEDBACK);
      reply.answers[0].scores = { direct: "2/2", specific: "1 / 2", evidence: "0", lens: 2, concise: 1 };
      expect(parseFeedback(JSON.stringify(reply))?.answers[0].scores).toEqual({
        direct: 2,
        specific: 1,
        evidence: 0,
        lens: 2,
        concise: 1,
      });
      reply.answers[0].scores.direct = "10/10";
      expect(parseFeedback(JSON.stringify(reply))).toBeNull();
    });

    it("skips a stray example object before the real reply", () => {
      const text = `Using the shape {"topic":"traction","scores":{}} here is my judgement:\n${FEEDBACK}`;
      expect(parseFeedback(text)?.answers).toHaveLength(5);
      expect(parseQuestions(`Shape: {"topic":"x"}\n${QUESTIONS_REPLY}`)?.questions).toHaveLength(5);
    });

    it("gives null when no topics were requested", () => {
      expect(parseFeedback(FEEDBACK, [])).toBeNull();
    });

    it("reads nested scores and criterion name variants", () => {
      const reply = JSON.parse(FEEDBACK);
      reply.answers[0].scores = {
        Direct: { score: 2, reason: "Answers first." },
        specificity: "1",
        evidence: { value: 0 },
        "investor lens": 2,
        conciseness: 1,
      };
      expect(parseFeedback(JSON.stringify(reply))?.answers[0].scores).toEqual({
        direct: 2,
        specific: 1,
        evidence: 0,
        lens: 2,
        concise: 1,
      });
    });
  });

  it.each(INVESTOR_TYPES)("round-trips the %s sample feedback", (type) => {
    expect(parseFeedback(JSON.stringify(SAMPLE_FEEDBACK[type]))).toEqual(SAMPLE_FEEDBACK[type]);
  });
});

describe("ruleFeedback", () => {
  it("is 0 on every criterion, with the fixed gap and fix", () => {
    const fb = ruleFeedback("team", "abusive");
    expect(CRITERIA.every((c) => fb.scores[c] === 0)).toBe(true);
    expect(fb).toMatchObject({ topic: "team", gap: GUARD_GAP, fix: GUARD_FIX, flag: "abusive" });
  });
});
