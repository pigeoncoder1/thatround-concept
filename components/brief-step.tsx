"use client";

import {
  INVESTOR_TYPES,
  LENSES,
  MAX,
  MIN_SUMMARY_WORDS,
  STAGES,
  STAGE_LABELS,
  TOPICS,
  TOPIC_LABELS,
  type InvestorType,
  type Stage,
} from "@/lib/investors";
import { SUMMARY_MESSAGES, guardSummary, letterWordCount } from "@/lib/guard";
import { Card, ErrorBox, Spinner, btn } from "./ui";

export type BriefState = {
  company: string;
  summary: string;
  stage: Stage;
  raising: string;
  investorType: InvestorType | null;
};

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20";

export function BriefStep(props: {
  brief: BriefState;
  isExample: boolean;
  onChange: (patch: Partial<BriefState>) => void;
  onLoadExample: () => void;
  onClear: () => void;
  onSubmit: () => void;
  loading: boolean;
  error: string | null;
}) {
  const { brief, onChange, loading } = props;
  const words = letterWordCount(brief.summary);
  const tooShort = words < MIN_SUMMARY_WORDS;
  // The same plain-code guard the server runs: a summary it would reject can't be submitted.
  const flag = tooShort ? null : guardSummary(brief.summary);
  const canSubmit = !tooShort && !flag && brief.investorType !== null && !loading;
  const lens = brief.investorType ? LENSES[brief.investorType] : null;

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) props.onSubmit();
      }}
    >
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">1. Your company</h2>
            <p className="mt-1 text-sm text-slate-600">A short summary is enough: what you do, traction so far, the team and the raise.</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={props.onLoadExample} className={btn.secondary} disabled={loading}>
              Load example startup
            </button>
            {(brief.summary || brief.company || brief.raising) && (
              <button type="button" onClick={props.onClear} className={btn.secondary} disabled={loading}>
                Clear
              </button>
            )}
          </div>
        </div>

        {props.isExample && (
          <p className="mt-4 inline-flex rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
            Sample data: Crumbcast is a fictional startup.
          </p>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-medium text-slate-800">
              Company name <span className="font-normal text-slate-500">(optional)</span>
            </span>
            <input
              className={`${inputClass} mt-1.5`}
              value={brief.company}
              maxLength={MAX.company}
              onChange={(e) => onChange({ company: e.target.value })}
              placeholder="e.g. Crumbcast"
              disabled={loading}
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-800">
              Raising <span className="font-normal text-slate-500">(optional)</span>
            </span>
            <input
              className={`${inputClass} mt-1.5`}
              value={brief.raising}
              maxLength={MAX.raising}
              onChange={(e) => onChange({ raising: e.target.value })}
              placeholder="e.g. £400k"
              disabled={loading}
            />
          </label>
        </div>

        <fieldset className="mt-4">
          <legend className="text-sm font-medium text-slate-800">Stage</legend>
          <div className="mt-1.5 inline-flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
            {STAGES.map((s) => (
              <label
                key={s}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-teal-700 ${
                  brief.stage === s ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <input
                  type="radio"
                  name="stage"
                  value={s}
                  checked={brief.stage === s}
                  onChange={() => onChange({ stage: s })}
                  className="sr-only"
                  disabled={loading}
                />
                {STAGE_LABELS[s]}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="mt-4 block">
          <span className="text-sm font-medium text-slate-800">Company summary</span>
          <textarea
            className={`${inputClass} mt-1.5 min-h-36 resize-y leading-relaxed`}
            value={brief.summary}
            maxLength={MAX.summary}
            onChange={(e) => onChange({ summary: e.target.value })}
            placeholder="What you do, who pays, traction so far, the team, and what you're raising for. About 100 words."
            disabled={loading}
          />
          <span className="mt-1 flex justify-between text-xs text-slate-500">
            <span className={tooShort && brief.summary ? "text-amber-700" : ""}>
              {words} words{tooShort ? ` · at least ${MIN_SUMMARY_WORDS} needed` : " · aim for about 100"}
            </span>
            <span>
              {brief.summary.length}/{MAX.summary}
            </span>
          </span>
        </label>
        {flag && (
          <p className="mt-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 ring-1 ring-amber-200">
            {SUMMARY_MESSAGES[flag]}
          </p>
        )}
      </Card>

      <Card>
        <h2 className="text-lg font-semibold text-slate-900">2. Who are you pitching?</h2>
        <p className="mt-1 text-sm text-slate-600">
          Each investor type asks through a different lens. Pick one, then try another to compare.
        </p>

        <div role="radiogroup" aria-label="Investor type" className="mt-4 grid gap-3 sm:grid-cols-2">
          {INVESTOR_TYPES.map((type) => {
            const selected = brief.investorType === type;
            return (
              <label
                key={type}
                className={`relative cursor-pointer rounded-xl border p-4 transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal-700 ${
                  selected
                    ? "border-teal-600 bg-teal-50/60 ring-1 ring-teal-600"
                    : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <input
                  type="radio"
                  name="investorType"
                  value={type}
                  checked={selected}
                  onChange={() => onChange({ investorType: type })}
                  className="sr-only"
                  disabled={loading}
                />
                <span className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{LENSES[type].label}</span>
                  <span
                    aria-hidden
                    className={`grid size-4 place-items-center rounded-full border ${
                      selected ? "border-teal-700 bg-teal-700" : "border-slate-300 bg-white"
                    }`}
                  >
                    {selected && <span className="size-1.5 rounded-full bg-white" />}
                  </span>
                </span>
                <span className="mt-1 block text-sm leading-snug text-slate-600">{LENSES[type].who}</span>
              </label>
            );
          })}
        </div>

        {lens && (
          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">How {lens.persona} reads your pitch</h3>
              <span className="text-xs text-slate-500">The model gets exactly this lens</span>
            </div>
            <ul className="mt-3 flex flex-wrap gap-2">
              {lens.cares.map((c) => (
                <li key={c} className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200">
                  {c}
                </li>
              ))}
            </ul>
            <dl className="mt-4 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
              {TOPICS.map((t) => (
                <div key={t} className="contents">
                  <dt className="font-medium text-slate-800">{TOPIC_LABELS[t]}</dt>
                  <dd className="text-slate-600">{lens.angles[t]}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button type="submit" className={`${btn.primary} sm:min-w-56`} disabled={!canSubmit}>
          {loading ? (
            <>
              <Spinner />
              <span className="animate-pulse-soft">Writing questions as {lens?.persona ?? "the investor"}…</span>
            </>
          ) : (
            "Get my questions"
          )}
        </button>
        {!loading && !canSubmit && (
          <p className="text-sm text-slate-500">
            {tooShort && brief.investorType === null
              ? "Add a summary (or load the example) and pick an investor type."
              : tooShort
                ? `Add a few more words to the summary (at least ${MIN_SUMMARY_WORDS}).`
                : flag
                  ? SUMMARY_MESSAGES[flag]
                  : "Pick an investor type."}
          </p>
        )}
      </div>
      {props.error && <ErrorBox message={props.error} onRetry={canSubmit ? props.onSubmit : undefined} />}
    </form>
  );
}
