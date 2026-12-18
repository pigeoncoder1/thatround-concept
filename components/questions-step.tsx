"use client";

import { LENSES, MAX, TOPIC_LABELS, wordCount, type InvestorType, type Topic } from "@/lib/investors";
import { TARGET_WORDS } from "@/lib/checks";
import { isTransient } from "@/lib/feedback-view";
import { ANSWER_HINTS, guardAnswer } from "@/lib/guard";
import type { QuestionsResponse } from "@/lib/schema";
import { AiLabel, AiTag, Card, ErrorBox, Spinner, btn } from "./ui";

export function QuestionsStep(props: {
  investorType: InvestorType;
  questions: QuestionsResponse;
  answers: Record<Topic, string>;
  examples: Record<Topic, string> | null;
  isExampleBrief: boolean;
  /** Company name and summary: words shared with them count as on-topic in the hints. */
  briefContext: string;
  onAnswer: (topic: Topic, value: string) => void;
  onFillExamples: () => void;
  onUseExampleStartup: () => void;
  onRetryQuestions: () => void;
  onBack: () => void;
  onSubmit: () => void;
  loading: null | "questions" | "feedback";
  error: string | null;
}) {
  const { questions, answers, examples } = props;
  const loading = props.loading === "feedback";
  const lens = LENSES[props.investorType];

  // Sample questions were written for Crumbcast. Never present them as questions about the
  // founder's own summary: offer the example startup instead, or another try at live.
  if (questions.mode === "sample" && !props.isExampleBrief) {
    const retrying = props.loading === "questions";
    return (
      <div className="space-y-5">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">{lens.label}</p>
          <h2 className="mt-1 text-lg font-semibold text-slate-900">Live questions aren&apos;t available right now</h2>
          <div className="mt-3">
            <AiLabel meta={questions} />
          </div>
          <p className="mt-3 max-w-2xl text-sm text-slate-600">
            So there are no questions written for your summary. You can try again, or practise the whole flow with
            Crumbcast, a fictional example startup, and its pre-written questions for {lens.persona}.
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {isTransient(questions.reason) && (
              <button
                type="button"
                onClick={props.onRetryQuestions}
                className={btn.primary}
                disabled={retrying}
              >
                {retrying ? (
                  <>
                    <Spinner />
                    <span className="animate-pulse-soft">Trying again…</span>
                  </>
                ) : (
                  "Try live questions again"
                )}
              </button>
            )}
            <button
              type="button"
              onClick={props.onUseExampleStartup}
              className={isTransient(questions.reason) ? btn.secondary : btn.primary}
              disabled={retrying}
            >
              Practise with the example startup
            </button>
            <button type="button" onClick={props.onBack} className={btn.secondary} disabled={retrying}>
              ← Back to brief
            </button>
          </div>
          {props.error && (
            <div className="mt-4">
              <ErrorBox message={props.error} />
            </div>
          )}

          <details className="group mt-5 rounded-xl border border-slate-200">
            <summary className="flex cursor-pointer items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-slate-900">
              Example questions for the sample startup
              <span className="text-xs font-medium text-slate-500 group-open:hidden">Show</span>
              <span className="hidden text-xs font-medium text-slate-500 group-open:inline">Hide</span>
            </summary>
            <div className="border-t border-slate-200 px-4 py-3">
              <p className="text-xs text-slate-600">
                Pre-written for Crumbcast, a fictional food-waste startup. They are not about your summary.
              </p>
              <ol className="mt-3 space-y-3">
                {questions.data.questions.map((q) => (
                  <li key={q.topic} className="text-sm">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {TOPIC_LABELS[q.topic]}
                    </span>
                    <p className="text-slate-800">{q.question}</p>
                  </li>
                ))}
              </ol>
            </div>
          </details>
        </Card>
      </div>
    );
  }

  const answered = questions.data.questions.filter((q) => answers[q.topic].trim()).length;
  const total = questions.data.questions.length;
  const canSubmit = answered === total && !loading;
  const source = questions.mode === "live" ? "live" : "sample";

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">{lens.label}</p>
            <h2 className="mt-1 text-lg font-semibold text-slate-900">Five questions {lens.persona} would ask</h2>
            <p className="mt-1 text-sm text-slate-600">
              Answer each in 2–4 sentences, with a specific number. Investors skim, so aim for {TARGET_WORDS} words or
              fewer.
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
          {questions.mode === "sample" && (
            <p className="text-xs text-slate-600">
              Pre-written questions for Crumbcast, the fictional example startup. They show how {lens.persona}&apos;s
              questions differ from other investor types.
            </p>
          )}
        </div>
      </Card>

      <ol className="space-y-4">
        {questions.data.questions.map((q, i) => {
          const value = answers[q.topic];
          const words = wordCount(value);
          const flag = value.trim() ? guardAnswer(value, `${q.question}\n${props.briefContext}`) : null;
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
                    <AiTag source={source} sampleText="Sample question" />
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
                  aria-describedby={flag ? `${id}-hint` : undefined}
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
                {flag && (
                  <p id={`${id}-hint`} className="mt-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 ring-1 ring-amber-200">
                    {ANSWER_HINTS[flag]}
                  </p>
                )}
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
          <p className="mt-2 text-xs text-slate-500">Answer all five to get scored. Two to four sentences each is fine.</p>
        )}
      </div>
      {props.error && <ErrorBox message={props.error} onRetry={canSubmit ? props.onSubmit : undefined} />}
    </div>
  );
}
