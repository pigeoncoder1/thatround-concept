/**
 * What the feedback screen and the prep sheet may show next to each answer. Pure, so it is
 * tested directly. The rule: a pre-written sample is about Crumbcast's example answers only.
 * When feedback is a sample and the answers are the founder's own, each answer shows only what
 * plain code computed from it (the guard's 0, or nothing), and the sample goes in a separate
 * "Example feedback" panel with no readiness score.
 */
import { guardPriority } from "./guard";
import { TOPICS, type Topic } from "./investors";
import { answerTotal, readiness, type AnswerFeedback, type FeedbackResponse, type FeedbackSet } from "./schema";

/** live: the model; rule: the plain-code guard; sample: pre-written for Crumbcast. */
export type ScoreSource = "live" | "rule" | "sample";

export type AnswerView =
  | { kind: "scored"; source: ScoreSource; feedback: AnswerFeedback; total: number }
  | { kind: "unscored" };

export type FeedbackView = {
  /** Readiness out of 100, or null when there is no honest overall score for these answers. */
  readiness: { value: number; source: ScoreSource } | null;
  priority: { text: string; source: ScoreSource } | null;
  answers: Record<Topic, AnswerView>;
  /** Pre-written feedback on Crumbcast's example answers, for a separate, collapsed panel. */
  examplePanel: FeedbackSet | null;
  /** True when live scoring wasn't available for the founder's own answers. */
  liveUnavailable: boolean;
};

function scored(feedback: AnswerFeedback, fallback: ScoreSource): AnswerView {
  return {
    kind: "scored",
    source: feedback.flag ? "rule" : fallback,
    feedback,
    total: answerTotal(feedback.scores),
  };
}

function byTopic(answers: AnswerFeedback[], source: ScoreSource): Record<Topic, AnswerView> {
  const map = new Map(answers.map((a) => [a.topic, a]));
  return Object.fromEntries(
    TOPICS.map((t) => {
      const fb = map.get(t);
      return [t, fb ? scored(fb, source) : ({ kind: "unscored" } as AnswerView)];
    }),
  ) as Record<Topic, AnswerView>;
}

export function feedbackView(res: FeedbackResponse): FeedbackView {
  if (res.mode === "live" || res.mode === "checked") {
    const source: ScoreSource = res.mode === "live" ? "live" : "rule";
    const anyRule = res.data.answers.some((a) => a.flag);
    return {
      readiness: { value: readiness(res.data), source },
      priority: { text: res.data.priority, source: anyRule ? "rule" : source },
      answers: byTopic(res.data.answers, source),
      examplePanel: null,
      liveUnavailable: false,
    };
  }

  if (res.exampleAnswers) {
    // The answers are exactly Crumbcast's, so the sample really is about them (labelled sample).
    return {
      readiness: { value: readiness(res.example), source: "sample" },
      priority: { text: res.example.priority, source: "sample" },
      answers: byTopic(res.example.answers, "sample"),
      examplePanel: null,
      liveUnavailable: false,
    };
  }

  return {
    readiness: null,
    priority: res.guarded.length
      ? { text: guardPriority(res.guarded.map((a) => a.topic)), source: "rule" }
      : null,
    answers: byTopic(res.guarded, "rule"),
    examplePanel: res.example,
    liveUnavailable: true,
  };
}

/** Reasons worth a "Try again" button: the next attempt could well be live. */
export function isTransient(reason: string): boolean {
  return ["error", "cut-off", "unparseable", "empty", "busy"].includes(reason);
}
