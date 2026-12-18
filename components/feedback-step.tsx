"use client";

import { useMemo, useState } from "react";
import { CRITERIA, LENSES, RUBRIC, TOPIC_LABELS, type InvestorType, type Topic } from "@/lib/investors";
import { TARGET_WORDS, checkAnswer, splitFigures } from "@/lib/checks";
import { feedbackView, isTransient, type ScoreSource } from "@/lib/feedback-view";
import { FLAG_LABELS } from "@/lib/guard";
import { SAMPLE_ANSWERS, SAMPLE_QUESTIONS } from "@/lib/samples";
import { answerTotal, verdict, type FeedbackResponse, type FeedbackSet, type QuestionsResponse } from "@/lib/schema";
import { AiLabel, AiTag, Card, ErrorBox, Spinner, btn } from "./ui";

const toneClass = {
  good: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  mid: "bg-amber-50 text-amber-900 ring-amber-200",
  low: "bg-rose-50 text-rose-800 ring-rose-200",
};

const SOURCE_TAG: Record<ScoreSource, string> = {
  live: "Live · Claude Haiku",
  rule: "Plain-code check · no AI",
  sample: "Sample",
};

function ScoreSegments({ value }: { value: number }) {
  return (
    <span className="flex gap-1" aria-hidden>
      {[0, 1].map((i) => (
        <span
          key={i}
          className={`h-2 w-7 rounded-full ${i < value ? (value === 2 ? "bg-emerald-500" : "bg-amber-400") : "bg-slate-200"}`}
        />
      ))}
    </span>
  );
}

function AnswerChecks({ answer }: { answer: string }) {
  const checks = checkAnswer(answer);
  return (
    <div className="space-y-3">
      <p className="text-sm leading-relaxed text-slate-800">
        {splitFigures(answer).map((part, j) =>
          part.figure ? (
            <mark key={j} className="rounded bg-teal-100 px-0.5 text-teal-900">
              {part.text}
            </mark>
          ) : (
            <span key={j}>{part.text}</span>
          ),
        )}
      </p>
      <div>
        <p className="text-xs font-semibold text-slate-500">In-browser checks · no AI</p>
        <ul className="mt-1.5 flex flex-wrap gap-2 text-xs">
          <li className={`rounded-full px-2.5 py-1 ring-1 ${checks.overTarget ? toneClass.mid : toneClass.good}`}>
            {checks.words} words {checks.overTarget ? `· over ${TARGET_WORDS}` : `· within ${TARGET_WORDS}`}
          </li>
          <li className={`rounded-full px-2.5 py-1 ring-1 ${checks.figures.length ? toneClass.good : toneClass.mid}`}>
            {checks.figures.length ? `Figures: ${checks.figures.join(", ")}` : "No figures found"}
          </li>
          <li className={`rounded-full px-2.5 py-1 ring-1 ${checks.filler.length ? toneClass.mid : toneClass.good}`}>
            {checks.filler.length ? `Filler: ${checks.filler.join(", ")}` : "No filler words found"}
          </li>
        </ul>
      </div>
    </div>
  );
}

/** Pre-written feedback on Crumbcast's example answers. Collapsed, and never about the founder. */
function ExamplePanel({ example, investorType, notice }: { example: FeedbackSet; investorType: InvestorType; notice: string }) {
  const sampleQuestions = SAMPLE_QUESTIONS[investorType].questions;
  return (
    <details className="group rounded-2xl border border-slate-200 bg-white shadow-sm">
      <summary className="flex cursor-pointer items-center justify-between gap-2 px-5 py-4 text-sm font-semibold text-slate-900 sm:px-6">
        Example feedback on the sample startup
        <span className="text-xs font-medium text-slate-500 group-open:hidden">Show</span>
        <span className="hidden text-xs font-medium text-slate-500 group-open:inline">Hide</span>
      </summary>
      <div className="space-y-4 border-t border-slate-200 px-5 py-4 sm:px-6">
        <AiLabel meta={{ mode: "sample", reason: "example", notice }} />
        <p className="text-sm text-slate-600">
          Pre-written feedback on the example answers of Crumbcast, a fictional startup, to show what a live judgement
          looks like. It is not about your answers.
        </p>
        <ol className="space-y-4">
          {example.answers.map((fb) => {
            const q = sampleQuestions.find((s) => s.topic === fb.topic);
            return (
              <li key={fb.topic} className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{TOPIC_LABELS[fb.topic]}</h3>
                  <span className="text-xs text-slate-500">Crumbcast&apos;s example: {answerTotal(fb.scores)}/10</span>
                </div>
                {q && <p className="mt-1 text-xs text-slate-500">Q: {q.question}</p>}
                <blockquote className="mt-2 border-l-2 border-slate-300 pl-3 text-sm text-slate-700">
                  {SAMPLE_ANSWERS[fb.topic]}
                </blockquote>
                <p className="mt-2 text-sm text-slate-800">
                  <span className="font-semibold">Still doesn&apos;t know: </span>
                  {fb.gap}
                </p>
                <p className="mt-1 text-sm text-slate-700">
                  <span className="font-semibold text-slate-900">Tighten it: </span>
                  {fb.fix}
                </p>
              </li>
            );
          })}
        </ol>
      </div>
    </details>
  );
}

export function FeedbackStep(props: {
  investorType: InvestorType;
  questions: QuestionsResponse;
  answers: Record<Topic, string>;
  feedback: FeedbackResponse;
  prepSheet: string;
  retrying: boolean;
  error: string | null;
  onRetry: () => void;
  onEditAnswers: () => void;
  onAnotherInvestor: () => void;
  onStartOver: () => void;
}) {
  const { feedback, questions, answers } = props;
  const lens = LENSES[props.investorType];
  const view = useMemo(() => feedbackView(feedback), [feedback]);
  const counts = useMemo(() => {
    const c = { good: 0, mid: 0, low: 0, unscored: 0 };
    for (const a of Object.values(view.answers)) {
      if (a.kind === "scored") c[verdict(a.total).tone]++;
      else c.unscored++;
    }
    return c;
  }, [view]);
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");
  const canRetry = feedback.mode === "sample" && view.liveUnavailable && isTransient(feedback.reason);
  const flagged = Object.values(view.answers).filter((a) => a.kind === "scored" && a.source === "rule").length;

  async function copySheet() {
    try {
      await navigator.clipboard.writeText(props.prepSheet);
      setCopied("copied");
    } catch {
      setCopied("failed");
    }
    window.setTimeout(() => setCopied("idle"), 2500);
  }

  function downloadSheet() {
    const blob = new Blob([props.prepSheet], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `investor-qa-prep-${props.investorType}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          {view.readiness ? (
            <div className="flex items-center gap-4">
              <div
                className="grid size-24 shrink-0 place-items-center rounded-full"
                style={{ background: `conic-gradient(#0f766e ${view.readiness.value * 3.6}deg, #e2e8f0 0deg)` }}
                role="img"
                aria-label={`Readiness ${view.readiness.value} out of 100`}
              >
                <div className="grid size-[4.75rem] place-items-center rounded-full bg-white">
                  <span className="text-2xl font-bold tabular-nums text-slate-900">{view.readiness.value}</span>
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">{lens.label}</p>
                <h2 className="text-lg font-semibold text-slate-900">Readiness {view.readiness.value}/100</h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  {counts.good} strong · {counts.mid} need work · {counts.low} weak
                </p>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">{lens.label}</p>
              <h2 className="text-lg font-semibold text-slate-900">Live scoring isn&apos;t available right now</h2>
              <p className="mt-1 max-w-xl text-sm text-slate-600">
                So your answers have no AI score. Below are the in-browser checks on what you typed
                {flagged ? `, and ${flagged} answer${flagged === 1 ? "" : "s"} that plain code scored 0` : ""}.{" "}
                {canRetry ? "Try again in a moment." : ""}
              </p>
            </div>
          )}
          <div className="flex flex-col gap-2 sm:ml-auto sm:items-end">
            <AiLabel meta={feedback} />
            {feedback.mode === "sample" && !view.liveUnavailable && (
              <p className="max-w-sm text-xs text-slate-600 sm:text-right">
                {questions.mode === "live"
                  ? "Pre-written feedback for Crumbcast's example answers to the pre-written questions, so it may not match these live questions exactly."
                  : "Pre-written feedback for Crumbcast's example answers, which are the answers shown here."}
              </p>
            )}
            {feedback.mode === "checked" && (
              <p className="max-w-sm text-xs text-slate-600 sm:text-right">
                Every answer was too short or off-topic, so plain code scored each one 0 and nothing was sent to the AI.
              </p>
            )}
            {canRetry && (
              <button type="button" onClick={props.onRetry} className={btn.primary} disabled={props.retrying}>
                {props.retrying ? (
                  <>
                    <Spinner />
                    <span className="animate-pulse-soft">Scoring again…</span>
                  </>
                ) : (
                  "Try scoring again"
                )}
              </button>
            )}
          </div>
        </div>

        {props.error && (
          <div className="mt-4">
            <ErrorBox message={props.error} />
          </div>
        )}

        {view.priority && (
          <div className="mt-5 rounded-xl bg-slate-900 p-4 text-white">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-300">Fix first</p>
              <p className="text-xs text-slate-400">{SOURCE_TAG[view.priority.source]}</p>
            </div>
            <p className="mt-1 text-sm leading-relaxed sm:text-base">{view.priority.text}</p>
          </div>
        )}

        <details className="group mt-4 rounded-xl border border-slate-200" open={!view.liveUnavailable}>
          <summary className="flex cursor-pointer items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-slate-900">
            How each answer is scored
            <span className="text-xs font-medium text-slate-500 group-open:hidden">Show</span>
            <span className="hidden text-xs font-medium text-slate-500 group-open:inline">Hide</span>
          </summary>
          <div className="border-t border-slate-200 px-4 py-3">
            <p className="text-sm text-slate-600">
              Five criteria, 0–2 each, so every answer is out of 10 and readiness is out of 100. Specific, evidence and
              concise are judged on the answer itself; direct and investor lens are judged against {lens.persona}&apos;s
              question and priorities. Before anything reaches the AI, plain code scores 0 for an answer that is under
              eight words, abusive, nonsense, off-topic or an instruction to the AI.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead>
                  <tr className="text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-1.5 pr-3 font-semibold">Criterion</th>
                    <th className="py-1.5 pr-3 font-semibold">2</th>
                    <th className="py-1.5 pr-3 font-semibold">1</th>
                    <th className="py-1.5 font-semibold">0</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {CRITERIA.map((c) => (
                    <tr key={c} className="align-top">
                      <td className="py-2 pr-3 font-medium text-slate-900">{RUBRIC[c].label}</td>
                      <td className="py-2 pr-3 text-slate-600">{RUBRIC[c].two}</td>
                      <td className="py-2 pr-3 text-slate-600">{RUBRIC[c].one}</td>
                      <td className="py-2 text-slate-600">{RUBRIC[c].zero}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </details>
      </Card>

      <ol className="space-y-4">
        {questions.data.questions.map((q, i) => {
          const a = view.answers[q.topic];
          const answer = answers[q.topic];
          return (
            <li key={q.topic}>
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="grid size-6 place-items-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                      {i + 1}
                    </span>
                    <h3 className="font-semibold text-slate-900">{TOPIC_LABELS[q.topic]}</h3>
                  </div>
                  {a.kind === "scored" ? (
                    <div className="flex items-center gap-2">
                      {a.feedback.flag && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-slate-300">
                          {FLAG_LABELS[a.feedback.flag]}
                        </span>
                      )}
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${toneClass[verdict(a.total).tone]}`}>
                        {verdict(a.total).label}
                      </span>
                      <span className="text-lg font-bold tabular-nums text-slate-900">
                        {a.total}
                        <span className="text-sm font-medium text-slate-500">/10</span>
                      </span>
                    </div>
                  ) : (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                      Not scored
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm text-slate-600">{q.question}</p>

                {a.kind === "scored" ? (
                  <>
                    <p className="mt-1">
                      <AiTag source={a.source} sampleText="Sample feedback" />
                    </p>
                    <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,15rem)_1fr]">
                      <ul className="space-y-2">
                        {CRITERIA.map((c) => (
                          <li key={c} className="flex items-center justify-between gap-3 text-sm">
                            <span className="text-slate-700">{RUBRIC[c].label}</span>
                            <span className="flex items-center gap-2">
                              <ScoreSegments value={a.feedback.scores[c]} />
                              <span className="w-7 text-right text-xs tabular-nums text-slate-500">
                                {a.feedback.scores[c]}/2
                              </span>
                            </span>
                          </li>
                        ))}
                      </ul>
                      <div className="space-y-3">
                        <div className="rounded-lg bg-amber-50 p-3 ring-1 ring-amber-200">
                          <p className="text-xs font-semibold uppercase tracking-wide text-amber-900">
                            What the investor still doesn&apos;t know
                          </p>
                          <p className="mt-1 text-sm text-slate-900">{a.feedback.gap}</p>
                        </div>
                        <p className="text-sm text-slate-700">
                          <span className="font-semibold text-slate-900">Tighten it: </span>
                          {a.feedback.fix}
                        </p>
                      </div>
                    </div>
                    <details className="group mt-4 rounded-lg border border-slate-200">
                      <summary className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm font-medium text-slate-800">
                        Your answer and in-browser checks
                        <span className="text-xs text-slate-500 group-open:hidden">Show</span>
                        <span className="hidden text-xs text-slate-500 group-open:inline">Hide</span>
                      </summary>
                      <div className="border-t border-slate-200 px-3 py-3">
                        <AnswerChecks answer={answer} />
                      </div>
                    </details>
                  </>
                ) : (
                  <div className="mt-4 rounded-lg border border-slate-200 px-3 py-3">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Your answer</p>
                    <AnswerChecks answer={answer} />
                  </div>
                )}
              </Card>
            </li>
          );
        })}
      </ol>

      {view.examplePanel && feedback.mode === "sample" && (
        <ExamplePanel example={view.examplePanel} investorType={props.investorType} notice={feedback.notice} />
      )}

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Your prep sheet</h2>
            <p className="mt-1 text-sm text-slate-600">
              Questions, your answers, the checks and any gaps to close, on one page. Plain text, ready to paste into
              your notes.
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={copySheet} className={btn.primary}>
              {copied === "copied" ? "Copied" : copied === "failed" ? "Copy failed: select the text" : "Copy prep sheet"}
            </button>
            <button type="button" onClick={downloadSheet} className={btn.secondary}>
              Download .txt
            </button>
          </div>
        </div>
        <pre className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800 ring-1 ring-slate-200">
          {props.prepSheet}
        </pre>
      </Card>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button type="button" onClick={props.onAnotherInvestor} className={btn.primary}>
          Practise for another investor type
        </button>
        <button type="button" onClick={props.onEditAnswers} className={btn.secondary}>
          Edit my answers
        </button>
        <button type="button" onClick={props.onStartOver} className={btn.secondary}>
          Start over
        </button>
      </div>
    </div>
  );
}
