"use client";

import { LENSES, MAX, TOPIC_LABELS, wordCount, type InvestorType, type Topic } from "@/lib/investors";
import { TARGET_WORDS } from "@/lib/checks";
import type { QuestionsResponse } from "@/lib/schema";
import { AiLabel, AiTag, Card, ErrorBox, Spinner, btn } from "./ui";

export function QuestionsStep(props: {
  investorType: InvestorType;
  questions: QuestionsResponse;
  answers: Record<Topic, string>;
  examples: Record<Topic, string> | null;
  isExampleBrief: boolean;
  onAnswer: (topic: Topic, value: string) => void;
  onFillExamples: () => void;
  onBack: () => void;
  onSubmit: () => void;
  loading: boolean;
  error: string | null;
}) {
  const { questions, answers, examples, loading } = props;
  const lens = LENSES[props.investorType];
  const answered = questions.data.questions.filter((q) => answers[q.topic].trim()).length;
  const total = questions.data.questions.length;
  const canSubmit = answered === total && !loading;

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">{lens.label}</p>
            <h2 className="mt-1 text-lg font-semibold text-slate-900">Five questions {lens.persona} would ask</h2>
            <p className="mt-1 text-sm text-slate-600">
              Answer each in a few lines. Investors skim, so aim for {TARGET_WORDS} words or fewer.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={props.onBack} className={btn.secondary} disabled={loading}>
              ← Back to brief
            </button>
            {examples && (
              <button type="button" onClick={props.onFillExamples} className={btn.secondary} disabled={loading}>
                Fill example answers
              </button>
            )}
          </div>
        </div>
        <div className="mt-4 flex flex-col items-start gap-2">
          <AiLabel meta={questions} />
          {questions.mode === "sample" && !props.isExampleBrief && (
            <p className="text-xs text-slate-600">
              These are pre-written questions for Crumbcast, a fictional startup, so they won&apos;t match your summary.
              They still show how {lens.persona}&apos;s questions differ from other investor types.
            </p>
          )}
        </div>
      </Card>

      <ol className="space-y-4">
        {questions.data.questions.map((q, i) => {
          const value = answers[q.topic];
          const words = wordCount(value);
          const id = `answer-${q.topic}`;
          return (
            <li key={q.topic}>
              <Card>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="grid size-6 place-items-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                    {i + 1}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {TOPIC_LABELS[q.topic]}
                  </span>
                  <span className="ml-auto">
                    <AiTag meta={questions} sampleText="Sample question" />
                  </span>
                </div>
                <label htmlFor={id} className="mt-3 block text-base font-medium leading-snug text-slate-900">
                  {q.question}
                </label>
                <p className="mt-1.5 text-sm text-slate-500">
                  <span className="font-medium text-slate-600">What they&apos;re testing:</span> {q.why}
                </p>
                <textarea
                  id={id}
                  className="mt-3 min-h-24 w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  value={value}
                  maxLength={MAX.answer}
                  onChange={(e) => props.onAnswer(q.topic, e.target.value)}
                  placeholder="Your answer, in your own words…"
                  disabled={loading}
                />
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className={words > TARGET_WORDS ? "text-amber-700" : ""}>
                    {words} words{words > TARGET_WORDS ? ` · over ${TARGET_WORDS}, consider cutting` : ""}
                  </span>
                  {examples && value.trim() !== examples[q.topic] && (
                    <button
                      type="button"
                      className={btn.ghost}
                      onClick={() => props.onAnswer(q.topic, examples[q.topic])}
                      disabled={loading}
                    >
                      Use Crumbcast&apos;s example answer
                    </button>
                  )}
                </div>
              </Card>
            </li>
          );
        })}
      </ol>

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-slate-200 bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:px-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-200" aria-hidden>
              <div className="h-full rounded-full bg-teal-600 transition-all" style={{ width: `${(answered / total) * 100}%` }} />
            </div>
            <span className="text-sm text-slate-600">
              {answered} of {total} answered
            </span>
          </div>
          <button type="button" onClick={props.onSubmit} className={`${btn.primary} sm:min-w-56`} disabled={!canSubmit}>
            {loading ? (
              <>
                <Spinner />
                <span className="animate-pulse-soft">Judging as {lens.persona}…</span>
              </>
            ) : (
              "Score my answers"
            )}
          </button>
        </div>
        {!loading && answered < total && (
          <p className="mt-2 text-xs text-slate-500">Answer all five to get scored. A sentence or two each is fine.</p>
        )}
      </div>
      {props.error && <ErrorBox message={props.error} onRetry={canSubmit ? props.onSubmit : undefined} />}
    </div>
  );
}
