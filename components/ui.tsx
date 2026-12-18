import type { ReactNode } from "react";
import type { AiMeta } from "@/lib/schema";

export const btn = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 disabled:shadow-none",
  secondary:
    "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50",
  ghost:
    "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-teal-800 transition hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50",
};

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 ${className}`}>
      {children}
    </section>
  );
}

export function Spinner() {
  return (
    <span
      aria-hidden
      className="inline-block size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
    />
  );
}

/**
 * Every AI output carries this label: "Live · Claude Haiku", the sample notice, or, when no
 * answer was fit to send to the AI, a note that only plain-code checks ran.
 */
export function AiLabel({ meta, className = "" }: { meta: AiMeta; className?: string }) {
  if (meta.mode === "live") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200 ${className}`}
      >
        <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />
        Live · Claude Haiku
      </span>
    );
  }
  if (meta.mode === "checked") {
    return (
      <span
        className={`inline-flex items-start gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800 ring-1 ring-slate-300 ${className}`}
      >
        <span aria-hidden className="mt-1 size-1.5 shrink-0 rounded-full bg-slate-500" />
        {meta.notice}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 ring-1 ring-amber-200 ${className}`}
    >
      <span aria-hidden className="mt-1 size-1.5 shrink-0 rounded-full bg-amber-500" />
      {meta.notice}
    </span>
  );
}

/** Compact per-item version of AiLabel, for cards inside a labelled AI output. */
export function AiTag({ source, sampleText }: { source: "live" | "rule" | "sample"; sampleText: string }) {
  if (source === "live") return <span className="text-xs font-medium text-emerald-700">Live · Claude Haiku</span>;
  if (source === "rule") return <span className="text-xs font-medium text-slate-600">Plain-code check · no AI</span>;
  return <span className="text-xs font-medium text-amber-700">{sampleText}</span>;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-900 ring-1 ring-rose-200">
      <span className="flex-1">{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className={btn.secondary}>
          Try again
        </button>
      )}
    </div>
  );
}
