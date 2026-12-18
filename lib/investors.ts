/**
 * Investor types, topics and the scoring rubric. Shared by the UI and the server routes, so the
 * lens a founder sees on screen is exactly the lens the model is told to use.
 */

export const TOPICS = ["traction", "why-now", "team", "valuation", "use-of-funds"] as const;
export type Topic = (typeof TOPICS)[number];

export const TOPIC_LABELS: Record<Topic, string> = {
  traction: "Traction",
  "why-now": "Why now",
  team: "Team",
  valuation: "Valuation & terms",
  "use-of-funds": "Use of funds",
};

export const STAGES = ["pre-seed", "seed", "bridge"] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABELS: Record<Stage, string> = {
  "pre-seed": "Pre-seed",
  seed: "Seed",
  bridge: "Bridge / seed+",
};

export const INVESTOR_TYPES = ["angel-network", "syndicate", "early-stage-vc", "seis-eis-fund"] as const;
export type InvestorType = (typeof INVESTOR_TYPES)[number];

export type InvestorLens = {
  label: string;
  /** Short persona name used in loading text, e.g. "Judging as a syndicate lead". */
  persona: string;
  who: string;
  cares: string[];
  angles: Record<Topic, string>;
};

export const LENSES: Record<InvestorType, InvestorLens> = {
  "angel-network": {
    label: "Angel network",
    persona: "an angel network",
    who: "A group of individual angels who hear pitches together and write personal cheques, often hoping for SEIS or EIS tax relief.",
    cares: [
      "Whether they trust the founder and would enjoy backing them",
      "A story a non-specialist can repeat to a friend",
      "SEIS or EIS eligibility on a personal cheque",
      "How they can help beyond money",
    ],
    angles: {
      traction: "Proof that real customers want it, in plain numbers or words a non-specialist can repeat.",
      "why-now": "Why this founder is starting this now, and the moment that made them commit.",
      team: "The founder story, full-time commitment and how they take advice.",
      valuation: "Whether the price is fair for a personal cheque, and whether SEIS or EIS applies.",
      "use-of-funds": "How long the money lasts, and what happens to their money if things slip.",
    },
  },
  syndicate: {
    label: "Syndicate",
    persona: "a syndicate lead",
    who: "A lead investor who does the diligence, writes a deal memo and invites backers to invest alongside them through one vehicle.",
    cares: [
      "Who else is in and how much is committed",
      "A one-paragraph thesis backers will read in the memo",
      "Terms the lead can defend to backers",
      "A clean cap table (one nominee or SPV line)",
    ],
    angles: {
      traction: "Momentum: what is committed, by whom, and what changed in the last 90 days.",
      "why-now": "The short thesis the lead will put in the deal memo for busy backers.",
      team: "Gaps the lead must disclose to backers, and how they are covered.",
      valuation: "Instrument and terms (equity, ASA or convertible), price, and fit with a syndicate vehicle.",
      "use-of-funds": "Milestones that let the next round be priced higher, so backers see a markup path.",
    },
  },
  "early-stage-vc": {
    label: "Early-stage VC",
    persona: "an early-stage VC",
    who: "A pre-seed or seed fund that needs each deal to have a real shot at returning the whole fund.",
    cares: [
      "A market big enough for a venture-scale outcome",
      "Growth rate and retention, not just totals",
      "Defensibility against incumbents and funded rivals",
      "Milestones and ownership into the next round",
    ],
    angles: {
      traction: "Growth rate, churn and retention, not totals; leading signs of pull.",
      "why-now": "The market shift that makes a venture-scale outcome possible now.",
      team: "Why this team wins against funded competitors or an incumbent building the feature.",
      valuation: "Round size, ownership for a lead, and how the price sets up the next round.",
      "use-of-funds": "The specific metrics this round reaches before the next raise.",
    },
  },
  "seis-eis-fund": {
    label: "SEIS/EIS fund",
    persona: "an SEIS/EIS fund manager",
    who: "A fund manager investing for individuals who want SEIS or EIS tax relief, so qualifying status matters as much as the pitch.",
    cares: [
      "HMRC advance assurance and qualifying status",
      "A genuine growth business with risk to capital",
      "Every pound spent on qualifying activity, on time",
      "Compliance paperwork and investor reporting",
    ],
    angles: {
      traction: "Evidence of a genuine growth-and-development trade with real risk to capital.",
      "why-now": "Why the company needs this money now to grow, and what stalls without it.",
      team: "Who owns SEIS/EIS compliance statements, certificates and investor reporting.",
      valuation: "Advance assurance status and how the round splits between SEIS and EIS.",
      "use-of-funds": "Whether all the money goes on qualifying activity, and when it will be spent.",
    },
  },
};

export const CRITERIA = ["direct", "specific", "evidence", "lens", "concise"] as const;
export type Criterion = (typeof CRITERIA)[number];

export const RUBRIC: Record<Criterion, { label: string; two: string; one: string; zero: string }> = {
  direct: {
    label: "Direct",
    two: "Answers the question asked in the first sentence",
    one: "Gets to the answer eventually, or answers part of it",
    zero: "Answers a different question",
  },
  specific: {
    label: "Specific",
    two: "Concrete numbers, names or dates",
    one: "Some detail, some vague claims",
    zero: "No concrete detail",
  },
  evidence: {
    label: "Evidence",
    two: "Proof an investor could check (revenue, customers, pilots, data)",
    one: "Some proof, some assertion",
    zero: "Assertion or opinion only",
  },
  lens: {
    label: "Investor lens",
    two: "Speaks to what this investor type cares about",
    one: "Touches on it",
    zero: "Ignores it",
  },
  concise: {
    label: "Concise",
    two: "About 70 words or fewer, no filler",
    one: "A bit padded",
    zero: "Rambling, or too thin to judge",
  },
};

export const MIN_SUMMARY_WORDS = 15;

export const MAX = {
  company: 60,
  summary: 800,
  raising: 30,
  question: 220,
  why: 160,
  answer: 400,
  gap: 220,
  fix: 240,
  priority: 300,
} as const;

export function isInvestorType(v: unknown): v is InvestorType {
  return typeof v === "string" && (INVESTOR_TYPES as readonly string[]).includes(v);
}

export function isStage(v: unknown): v is Stage {
  return typeof v === "string" && (STAGES as readonly string[]).includes(v);
}

export function isTopic(v: unknown): v is Topic {
  return typeof v === "string" && (TOPICS as readonly string[]).includes(v);
}

export function wordCount(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}
