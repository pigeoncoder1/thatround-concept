import { LENSES, STAGE_LABELS, TOPIC_LABELS, type InvestorType, type Stage, type Topic } from "./investors";
import { answerTotal, readiness, type AiMeta, type FeedbackSet, type QuestionSet } from "./schema";

export function formatDate(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function sourceLabel(meta: AiMeta): string {
  return meta.mode === "live" ? "Live · Claude Haiku" : "Sample output (pre-written for a fictional startup)";
}

export function buildPrepSheet(opts: {
  company: string;
  stage: Stage;
  raising: string;
  investorType: InvestorType;
  questions: QuestionSet;
  questionsMeta: AiMeta;
  answers: Record<Topic, string>;
  feedback: FeedbackSet;
  feedbackMeta: AiMeta;
  date: Date;
}): string {
  const lens = LENSES[opts.investorType];
  const heading = [opts.company || "My company", STAGE_LABELS[opts.stage], opts.raising && `Raising ${opts.raising}`]
    .filter(Boolean)
    .join(" · ");

  const blocks = opts.questions.questions.map((q, i) => {
    const fb = opts.feedback.answers.find((a) => a.topic === q.topic);
    const total = fb ? answerTotal(fb.scores) : 0;
    return [
      `${i + 1}. ${TOPIC_LABELS[q.topic]}${fb ? ` (${total}/10)` : ""}`,
      `Q: ${q.question}`,
      `My answer: ${opts.answers[q.topic].trim()}`,
      fb ? `Investor still doesn't know: ${fb.gap}` : "",
      fb ? `Tighten it: ${fb.fix}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  });

  return [
    "INVESTOR Q&A PREP SHEET",
    heading,
    `Practising for: ${lens.label}`,
    `Readiness: ${readiness(opts.feedback)}/100`,
    `Prepared ${formatDate(opts.date)}`,
    "",
    `Fix first: ${opts.feedback.priority}`,
    "",
    ...blocks.flatMap((b) => [b, ""]),
    `Questions: ${sourceLabel(opts.questionsMeta)}`,
    `Feedback: ${sourceLabel(opts.feedbackMeta)}`,
    "Made with Investor Q&A sparring partner, an unofficial concept for ThatRound. Not affiliated with or endorsed by ThatRound.",
  ].join("\n");
}
