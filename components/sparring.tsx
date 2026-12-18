"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { TOPICS, type Topic } from "@/lib/investors";
import { buildPrepSheet } from "@/lib/prep-sheet";
import { SAMPLE_ANSWERS, SAMPLE_STARTUP } from "@/lib/samples";
import type { FeedbackResponse, QuestionsResponse } from "@/lib/schema";
import { BriefStep, type BriefState } from "./brief-step";
import { FeedbackStep } from "./feedback-step";
import { QuestionsStep } from "./questions-step";

type Step = "brief" | "questions" | "feedback";

const EMPTY_BRIEF: BriefState = { company: "", summary: "", stage: "pre-seed", raising: "", investorType: null };
const EMPTY_ANSWERS = Object.fromEntries(TOPICS.map((t) => [t, ""])) as Record<Topic, string>;
const STEPS: Array<{ id: Step; label: string }> = [
  { id: "brief", label: "Brief" },
  { id: "questions", label: "Questions" },
  { id: "feedback", label: "Feedback" },
];

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 60_000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const json = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
    if (!res.ok || !json) {
      throw new Error(json?.error ?? "Something went wrong on the server. Please try again.");
    }
    return json;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("That took too long. Please try again.");
    }
    if (error instanceof TypeError) {
      throw new Error("Couldn't reach the server. Check your connection and try again.");
    }
    throw error;
  } finally {
    window.clearTimeout(timer);
  }
}

export function Sparring() {
  const [step, setStep] = useState<Step>("brief");
  const [brief, setBrief] = useState<BriefState>(EMPTY_BRIEF);
  const [questions, setQuestions] = useState<QuestionsResponse | null>(null);
  const [answers, setAnswers] = useState<Record<Topic, string>>(EMPTY_ANSWERS);
  const [feedback, setFeedback] = useState<FeedbackResponse | null>(null);
  const [loading, setLoading] = useState<null | "questions" | "feedback">(null);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState<boolean | null>(null);
  const [sheetDate, setSheetDate] = useState<Date | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/questions")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { live?: boolean } | null) => {
        if (!cancelled && d) setLive(Boolean(d.live));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const isExampleBrief = brief.summary.trim() === SAMPLE_STARTUP.summary;
  const examples = isExampleBrief ? SAMPLE_ANSWERS : null;

  function goTo(next: Step) {
    setStep(next);
    setError(null);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function briefPayload() {
    return {
      company: brief.company.trim(),
      summary: brief.summary.trim(),
      stage: brief.stage,
      raising: brief.raising.trim(),
      investorType: brief.investorType,
    };
  }

  async function getQuestions() {
    if (!brief.investorType || loading) return;
    setLoading("questions");
    setError(null);
    try {
      const result = await postJson<QuestionsResponse>("/api/questions", briefPayload());
      setQuestions(result);
      setAnswers(EMPTY_ANSWERS);
      setFeedback(null);
      goTo("questions");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(null);
    }
  }

  async function scoreAnswers() {
    if (!questions || loading) return;
    setLoading("feedback");
    setError(null);
    try {
      const items = questions.data.questions.map((q) => ({
        topic: q.topic,
        question: q.question,
        answer: answers[q.topic].trim(),
      }));
      const result = await postJson<FeedbackResponse>("/api/feedback", { ...briefPayload(), items });
      setFeedback(result);
      setSheetDate(new Date());
      goTo("feedback");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(null);
    }
  }

  const prepSheet = useMemo(() => {
    if (!questions || !feedback || !brief.investorType || !sheetDate) return "";
    return buildPrepSheet({
      company: brief.company.trim(),
      stage: brief.stage,
      raising: brief.raising.trim(),
      investorType: brief.investorType,
      questions: questions.data,
      questionsMeta: questions,
      answers,
      feedback,
      date: sheetDate,
    });
  }, [questions, feedback, brief, answers, sheetDate]);

  const stepIndex = STEPS.findIndex((s) => s.id === step);

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 py-5">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="grid size-9 place-items-center rounded-lg bg-slate-900 font-mono text-[0.7rem] font-bold tracking-tight text-white"
          >
            Q&amp;A
          </span>
          <div className="leading-tight">
            <p className="font-semibold text-slate-900">Investor Q&amp;A sparring partner</p>
            <p className="text-xs text-slate-500">a concept for ThatRound</p>
          </div>
        </div>
        {live !== null && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${
              live ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-amber-50 text-amber-900 ring-amber-200"
            }`}
            title={
              live
                ? "Questions and feedback are generated live by Claude Haiku, within a per-visitor hourly limit."
                : "Live AI is off, so you'll see pre-written sample questions and feedback for a fictional startup."
            }
          >
            <span aria-hidden className={`size-1.5 rounded-full ${live ? "bg-emerald-500" : "bg-amber-500"}`} />
            {live ? "Live AI on" : "Sample mode"}
          </span>
        )}
      </header>

      <div ref={topRef} className="scroll-mt-4" />

      {step === "brief" && (
        <div className="grid gap-5 pb-6 pt-4 lg:grid-cols-[1fr_20rem] lg:items-center">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Rehearse the questions your next investor will ask.
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
              An angel network, a syndicate lead, an early-stage VC and an SEIS/EIS fund each read the same pitch
              differently. Pick one, answer their five questions, and see a transparent score with what they still
              don&apos;t know, before you apply.
            </p>
          </div>
          <aside className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 text-sm text-slate-700">
            <p className="font-semibold text-teal-900">How to try it (2 minutes)</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>Click <strong>Load example startup</strong>, or paste your own summary.</li>
              <li>Pick an investor type and click <strong>Get my questions</strong>.</li>
              <li>Answer, or click <strong>Fill example answers</strong>, then <strong>Score my answers</strong>.</li>
              <li>Try a second investor type to see the questions change.</li>
            </ol>
          </aside>
        </div>
      )}

      <nav aria-label="Progress" className="mb-5">
        <ol className="flex flex-wrap items-center gap-2 text-sm">
          {STEPS.map((s, i) => (
            <li key={s.id} className="flex items-center gap-2">
              <span
                className={`flex items-center gap-2 rounded-full px-3 py-1 font-medium ${
                  i === stepIndex
                    ? "bg-slate-900 text-white"
                    : i < stepIndex
                      ? "bg-teal-100 text-teal-900"
                      : "bg-slate-100 text-slate-500"
                }`}
                aria-current={i === stepIndex ? "step" : undefined}
              >
                <span className="tabular-nums">{i + 1}</span>
                {s.label}
              </span>
              {i < STEPS.length - 1 && <span aria-hidden className="h-px w-4 bg-slate-300 sm:w-8" />}
            </li>
          ))}
        </ol>
      </nav>

      {step === "brief" && (
        <BriefStep
          brief={brief}
          isExample={isExampleBrief}
          onChange={(patch) => setBrief((b) => ({ ...b, ...patch }))}
          onLoadExample={() => setBrief((b) => ({ ...b, ...SAMPLE_STARTUP }))}
          onClear={() => setBrief((b) => ({ ...EMPTY_BRIEF, investorType: b.investorType }))}
          onSubmit={getQuestions}
          loading={loading === "questions"}
          error={error}
        />
      )}

      {step === "questions" && questions && brief.investorType && (
        <QuestionsStep
          investorType={brief.investorType}
          questions={questions}
          answers={answers}
          examples={examples}
          isExampleBrief={isExampleBrief}
          briefContext={`${brief.company}\n${brief.summary}`}
          onAnswer={(topic, value) => setAnswers((a) => ({ ...a, [topic]: value }))}
          onFillExamples={() => setAnswers({ ...SAMPLE_ANSWERS })}
          onUseExampleStartup={() => {
            // The sample questions were written for Crumbcast, so switch the brief to match them.
            setBrief((b) => ({ ...b, ...SAMPLE_STARTUP }));
            setAnswers(EMPTY_ANSWERS);
            setError(null);
          }}
          onRetryQuestions={getQuestions}
          onBack={() => goTo("brief")}
          onSubmit={scoreAnswers}
          loading={loading}
          error={error}
        />
      )}

      {step === "feedback" && questions && feedback && brief.investorType && (
        <FeedbackStep
          investorType={brief.investorType}
          questions={questions}
          answers={answers}
          feedback={feedback}
          prepSheet={prepSheet}
          retrying={loading === "feedback"}
          error={error}
          onRetry={scoreAnswers}
          onEditAnswers={() => {
            setFeedback(null);
            goTo("questions");
          }}
          onAnotherInvestor={() => {
            setQuestions(null);
            setFeedback(null);
            setAnswers(EMPTY_ANSWERS);
            setBrief((b) => ({ ...b, investorType: null }));
            goTo("brief");
          }}
          onStartOver={() => {
            setQuestions(null);
            setFeedback(null);
            setAnswers(EMPTY_ANSWERS);
            setBrief(EMPTY_BRIEF);
            goTo("brief");
          }}
        />
      )}
    </div>
  );
}
