import { checkAnswer } from "./checks";
import { feedbackView, type ScoreSource } from "./feedback-view";
import { FLAG_LABELS } from "./guard";
import { LENSES, STAGE_LABELS, TOPIC_LABELS, type InvestorType, type Stage, type Topic } from "./investors";
import type { FeedbackResponse, QuestionSet, QuestionsMeta } from "./schema";

export function formatDate(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

const SOURCE_NOTE: Record<ScoreSource, string> = {
  live: "",
  rule: " · plain-code check, no AI",
  sample: " · sample",
};

function questionsLabel(meta: QuestionsMeta): string {
  return meta.mode === "live" ? "Live · Claude Haiku" : "Sample output (pre-written for a fictional startup)";
}

function feedbackLabel(res: FeedbackResponse, liveUnavailable: boolean): string {
  if (res.mode === "live") return "Live · Claude Haiku";
  if (res.mode === "checked") return "Plain-code checks only: no answer was fit to send to the AI";
  if (liveUnavailable) return "Live scoring wasn't available, so only plain-code checks are included";
  return "Sample output (pre-written for the fictional startup's example answers)";
}

function checksLine(answer: string): string {
  const c = checkAnswer(answer);
  return [
    `${c.words} words`,
    c.figures.length ? `figures: ${c.figures.join(", ")}` : "no figures",
    c.filler.length ? `filler: ${c.filler.join(", ")}` : "no filler words",
  ].join(" · ");
}

export function buildPrepSheet(opts: {
  company: string;
  stage: Stage;
  raising: string;
  investorType: InvestorType;
  questions: QuestionSet;
  questionsMeta: QuestionsMeta;
  answers: Record<Topic, string>;
  feedback: FeedbackResponse;
  date: Date;
}): string {
  const lens = LENSES[opts.investorType];
  const view = feedbackView(opts.feedback);
  const heading = [opts.company || "My company", STAGE_LABELS[opts.stage], opts.raising && `Raising ${opts.raising}`]
    .filter(Boolean)
    .join(" · ");

  const blocks = opts.questions.questions.map((q, i) => {
    const a = view.answers[q.topic];
    const lines = [
      `${i + 1}. ${TOPIC_LABELS[q.topic]}${a.kind === "scored" ? ` (${a.total}/10${SOURCE_NOTE[a.source]})` : ""}`,
      `Q: ${q.question}`,
      `My answer: ${opts.answers[q.topic].trim()}`,
      `Checks: ${checksLine(opts.answers[q.topic])}`,
    ];
    if (a.kind === "scored") {
      if (a.feedback.flag) lines.push(`Flag: ${FLAG_LABELS[a.feedback.flag]}`);
      lines.push(`Investor still doesn't know: ${a.feedback.gap}`, `Tighten it: ${a.feedback.fix}`);
    }
    return lines.join("\n");
  });

  return [
    "INVESTOR Q&A PREP SHEET",
    heading,
    `Practising for: ${lens.label}`,
    view.readiness ? `Readiness: ${view.readiness.value}/100${SOURCE_NOTE[view.readiness.source]}` : "Readiness: not scored",
    `Prepared ${formatDate(opts.date)}`,
    "",
    ...(view.priority ? [`Fix first: ${view.priority.text}`, ""] : []),
    ...blocks.flatMap((b) => [b, ""]),
    `Questions: ${questionsLabel(opts.questionsMeta)}`,
    `Feedback: ${feedbackLabel(opts.feedback, view.liveUnavailable)}`,
    "Made with Investor Q&A sparring partner, an unofficial concept for ThatRound. Not affiliated with or endorsed by ThatRound.",
  ].join("\n");
}
