"use client";

import { useMemo, useState } from "react";
import { CRITERIA, LENSES, RUBRIC, TOPIC_LABELS, type InvestorType, type Topic } from "@/lib/investors";
import { TARGET_WORDS, checkAnswer, splitFigures } from "@/lib/checks";
import { answerTotal, readiness, verdict, type FeedbackResponse, type QuestionsResponse } from "@/lib/schema";
import { AiLabel, AiTag, Card, btn } from "./ui";

const toneClass = {
  good: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  mid: "bg-amber-50 text-amber-900 ring-amber-200",
  low: "bg-rose-50 text-rose-800 ring-rose-200",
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

export function FeedbackStep(props: {
  investorType: InvestorType;
  questions: QuestionsResponse;
  answers: Record<Topic, string>;
  feedback: FeedbackResponse;
  answersAreExamples: boolean;
  prepSheet: string;
  onEditAnswers: () => void;
  onAnotherInvestor: () => void;
  onStartOver: () => void;
}) {
  const { feedback, questions, answers } = props;
  const lens = LENSES[props.investorType];
  const score = readiness(feedback.data);
  const counts = useMemo(() => {
    const c = { good: 0, mid: 0, low: 0 };
    for (const a of feedback.data.answers) c[verdict(answerTotal(a.scores)).tone]++;
    return c;
  }, [feedback]);
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");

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
          <div className="flex items-center gap-4">
            <div
              className="grid size-24 shrink-0 place-items-center rounded-full"
              style={{
                background: `conic-gradient(#0f766e ${score * 3.6}deg, #e2e8f0 0deg)`,
              }}
              role="img"
              aria-label={`Readiness ${score} out of 100`}
            >
              <div className="grid size-[4.75rem] place-items-center rounded-full bg-white">
                <span className="text-2xl font-bold tabular-nums text-slate-900">{score}</span>
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">{lens.label}</p>
              <h2 className="text-lg font-semibold text-slate-900">Readiness {score}/100</h2>
              <p className="mt-0.5 text-sm text-slate-600">
                {counts.good} strong · {counts.mid} need work · {counts.low} weak
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:ml-auto sm:items-end">
            <AiLabel meta={feedback} />
            {feedback.mode === "sample" && (
              <p className="max-w-sm text-xs text-slate-600 sm:text-right">
                {!props.answersAreExamples
                  ? "This feedback was pre-written for Crumbcast's example answers, so it doesn't reflect what you typed. The in-browser checks under each answer do use your text."
                  : questions.mode === "live"
                    ? "This feedback was pre-written for Crumbcast's example answers to the pre-written questions, so it may not match these live questions exactly."
                    : "This feedback was pre-written for Crumbcast's example answers, which are the answers shown here."}
              </p>
            )}
          </div>
        </div>

        <div className="mt-5 rounded-xl bg-slate-900 p-4 text-white">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-300">Fix first</p>
          <p className="mt-1 text-sm leading-relaxed sm:text-base">{feedback.data.priority}</p>
        </div>

        <details className="group mt-4 rounded-xl border border-slate-200" open>
          <summary className="flex cursor-pointer items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-slate-900">
            How each answer is scored
            <span className="text-xs font-medium text-slate-500 group-open:hidden">Show</span>
            <span className="hidden text-xs font-medium text-slate-500 group-open:inline">Hide</span>
          </summary>
          <div className="border-t border-slate-200 px-4 py-3">
            <p className="text-sm text-slate-600">
              Five criteria, 0–2 each, so every answer is out of 10 and readiness is out of 100. Specific, evidence and
              concise are judged on the answer itself; direct and investor lens are judged against {lens.persona}&apos;s
              question and priorities.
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
          const fb = feedback.data.answers.find((a) => a.topic === q.topic);
          if (!fb) return null;
          const total = answerTotal(fb.scores);
          const v = verdict(total);
          const answer = answers[q.topic];
          const checks = checkAnswer(answer);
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
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${toneClass[v.tone]}`}>
                      {v.label}
                    </span>
                    <span className="text-lg font-bold tabular-nums text-slate-900">
                      {total}
                      <span className="text-sm font-medium text-slate-500">/10</span>
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-sm text-slate-600">{q.question}</p>
                <p className="mt-1">
                  <AiTag meta={feedback} sampleText="Sample feedback" />
                </p>

                <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,15rem)_1fr]">
                  <ul className="space-y-2">
                    {CRITERIA.map((c) => (
                      <li key={c} className="flex items-center justify-between gap-3 text-sm">
                        <span className="text-slate-700">{RUBRIC[c].label}</span>
                        <span className="flex items-center gap-2">
                          <ScoreSegments value={fb.scores[c]} />
                          <span className="w-7 text-right text-xs tabular-nums text-slate-500">{fb.scores[c]}/2</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="space-y-3">
                    <div className="rounded-lg bg-amber-50 p-3 ring-1 ring-amber-200">
                      <p className="text-xs font-semibold uppercase tracking-wide text-amber-900">
                        What the investor still doesn&apos;t know
                      </p>
                      <p className="mt-1 text-sm text-slate-900">{fb.gap}</p>
                    </div>
                    <p className="text-sm text-slate-700">
                      <span className="font-semibold text-slate-900">Tighten it: </span>
                      {fb.fix}
                    </p>
                  </div>
                </div>

                <details className="group mt-4 rounded-lg border border-slate-200">
                  <summary className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm font-medium text-slate-800">
                    Your answer and in-browser checks
                    <span className="text-xs text-slate-500 group-open:hidden">Show</span>
                    <span className="hidden text-xs text-slate-500 group-open:inline">Hide</span>
                  </summary>
                  <div className="space-y-3 border-t border-slate-200 px-3 py-3">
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
                        <li
                          className={`rounded-full px-2.5 py-1 ring-1 ${checks.overTarget ? toneClass.mid : toneClass.good}`}
                        >
                          {checks.words} words {checks.overTarget ? `· over ${TARGET_WORDS}` : `· within ${TARGET_WORDS}`}
                        </li>
                        <li
                          className={`rounded-full px-2.5 py-1 ring-1 ${checks.figures.length ? toneClass.good : toneClass.mid}`}
                        >
                          {checks.figures.length
                            ? `Figures: ${checks.figures.join(", ")}`
                            : "No figures found"}
                        </li>
                        <li
                          className={`rounded-full px-2.5 py-1 ring-1 ${checks.filler.length ? toneClass.mid : toneClass.good}`}
                        >
                          {checks.filler.length ? `Filler: ${checks.filler.join(", ")}` : "No filler words found"}
                        </li>
                      </ul>
                    </div>
                  </div>
                </details>
              </Card>
            </li>
          );
        })}
      </ol>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Your prep sheet</h2>
            <p className="mt-1 text-sm text-slate-600">
              Questions, your answers and the gaps to close, on one page. Plain text, ready to paste into your notes.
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
