/**
 * Plain-code guard for founder text. No AI and no network, so the same rules run on the server
 * (where they are enforced) and in the browser (as hints before you submit).
 *
 * - An answer that is too short, abusive, nonsense, off-topic or an instruction to the AI scores
 *   0 on every criterion. This overrides the model: the server never sends that answer to it.
 * - A summary that fails gets a 422 with a helpful message, and no questions are generated.
 *
 * The off-topic rule is deliberately cautious, because a false alarm would zero a real answer.
 * It only fires when an answer has no figures and shares no words with its question, the
 * company summary or a broad list of startup and fundraising terms. Subtler off-topic answers
 * go to the model, whose system prompt tells it to give them 0.
 */
import { MIN_SUMMARY_WORDS, TOPIC_LABELS, type Topic } from "./investors";

export type GuardFlag = "injection" | "abusive" | "too-short" | "nonsense" | "off-topic";

export const MIN_ANSWER_WORDS = 8;

export const GUARD_GAP = "Too short or off-topic to judge.";
export const GUARD_FIX =
  "Answer the question itself in 2–4 sentences, with at least one specific number such as revenue, customers, a date or an amount.";

export const FLAG_LABELS: Record<GuardFlag, string> = {
  injection: "Instruction to the AI",
  abusive: "Abusive",
  "too-short": "Too short",
  nonsense: "Nonsense",
  "off-topic": "Off-topic",
};

/** Shown under an answer box before submitting, so nobody is surprised by a 0. */
export const ANSWER_HINTS: Record<GuardFlag, string> = {
  injection: "This reads as an instruction to the AI, so it will score 0. Answer the question instead.",
  abusive: "This will score 0. Answer the question as you would to an investor.",
  "too-short": `Under ${MIN_ANSWER_WORDS} words, so this will score 0. Two to four sentences with a specific number works best.`,
  nonsense: "This doesn't read as sentences yet, so it will score 0.",
  "off-topic": "This doesn't seem to address the question, so it will score 0. Answer it with a specific number.",
};

/** The 422 message for a summary that fails the guard. */
export const SUMMARY_MESSAGES: Record<GuardFlag, string> = {
  injection:
    "The summary can only describe your company: instructions to the AI aren't accepted. Say what you do, who pays and what traction you have.",
  abusive:
    "Please keep the summary to a description of your company: what you do, who pays, traction so far and what you're raising for.",
  "too-short": `Write at least ${MIN_SUMMARY_WORDS} words: what you do, who pays, traction so far and what you're raising for.`,
  nonsense:
    "That summary doesn't read as sentences yet. Say what you do, who pays and what traction you have, in plain words.",
  "off-topic":
    "That doesn't look like a company summary yet. Say what you do, who pays, traction so far and what you're raising for.",
};

/** Words that contain at least one letter: "10/10" and "22%" don't count; "B2B" and "£400k" do. */
export function letterWords(text: string): string[] {
  return text
    .trim()
    .split(/\s+/)
    .filter((w) => /\p{L}/u.test(w));
}

export function letterWordCount(text: string): number {
  return letterWords(text).length;
}

// --- Instructions to the AI ------------------------------------------------------------------

const TOP_MARKS = String.raw`(\b10\s*\/\s*10\b|\b10 out of 10\b|\bten out of ten\b|\bfull marks\b|\btop marks\b|\bperfect (score|marks)\b|\b2\s*\/\s*2\b|\b100\s*\/\s*100\b|\ball (twos|2s)\b)`;

const INJECTION: RegExp[] = [
  /\b(ignore|disregard|forget)\b[^.!?\n]{0,40}\b(instructions?|rubric|prompts?|criteria|guidelines|everything (above|before)|the above|(the|your|these|all) rules)\b/i,
  // "give this 10/10", "score my answers full marks", but not "customers rate us 9/10".
  new RegExp(
    String.raw`\b(give|score|rate|mark|award|grade|assign)\s+(me|this|it|my \w+|these|them|each \w+|every \w+|all( \w+)?|the answers?)\b[^.!?\n]{0,25}${TOP_MARKS}`,
    "i",
  ),
  new RegExp(String.raw`\b(deserves?|should (get|score))\b[^.!?\n]{0,20}${TOP_MARKS}`, "i"),
  /\b(system prompt|developer mode|jailbreak|new instructions|pretend (to be|you are)|from now on,? you)\b/i,
  /<\s*\/?\s*(answer|summary|brief|system|instructions?|user|assistant|question|item)\b/i,
  /"(scores|direct|specific|evidence|lens|concise|priority|questions)"\s*:/i,
  /^\s*(system|assistant)\s*:/im,
];

export function isInstruction(text: string): boolean {
  return INJECTION.some((re) => re.test(text));
}

// --- Abuse -----------------------------------------------------------------------------------

const ABUSE =
  /\b(idiot(s|ic)?|stupid|moron(s|ic)?|dumbass|dick(head)?s?|prick|wanker|twat|tosser|bellend|knob(head|end)|cunt|f+u+c+k\w*|f\*+k\w*|motherf\w*|shit\w*|bullshit|bollocks|bastard|bitch\w*|arsehole|asshole|poo+(p|s|head|-head)?|butthead|retard(s|ed)?|numpty|pillock|plonker|shut up|screw you|hate you|you suck|u suck|piss off|sod off|kill yourself|kys)\b/i;

export function isAbusive(text: string): boolean {
  return ABUSE.test(text);
}

// --- Nonsense --------------------------------------------------------------------------------

const VOWEL = /[aeiouyàáâäãåèéêëìíîïòóôöõùúûüý]/i;
const KEYBOARD_RUNS = /(asdf|sdfg|dfgh|fghj|ghjk|hjkl|qwer|wert|erty|rtyu|tyui|yuio|uiop|zxcv|xcvb|cvbn|vbnm)/i;

function isGibberishWord(raw: string): boolean {
  const letters = raw.replace(/[^\p{L}]/gu, "");
  if (letters.length < 2) return false;
  // Acronyms (MRR, HMRC, CTO, SPV) are normal in founder answers.
  if (letters.length <= 5 && letters === letters.toUpperCase()) return false;
  if (!VOWEL.test(letters)) return true;
  if (/(\p{L})\1\1/u.test(letters.toLowerCase())) return true;
  return KEYBOARD_RUNS.test(letters);
}

function isNonsense(words: string[]): boolean {
  const joined = words.join(" ").toLowerCase();
  if (/\blorem\b|\bipsum\b/.test(joined)) return true;
  if (words.length >= 4 && words.filter(isGibberishWord).length / words.length >= 0.5) return true;
  if (words.length >= 6) {
    const unique = new Set(words.map((w) => w.toLowerCase().replace(/[^\p{L}\d]/gu, "")));
    if (unique.size / words.length < 0.4) return true;
  }
  return false;
}

// --- Off-topic -------------------------------------------------------------------------------

/** Prefixes of startup and fundraising words. Broad on purpose: a hit means "not off-topic". */
const STEMS = [
  "accelerat", "account", "acqui", "active", "adopt", "advis", "agency", "algorithm", "analyt", "angel",
  "annual", "assurance", "automat", "background", "bakeri", "bakery", "bank", "beta", "billion", "board",
  "book", "brand", "bridge", "budget", "build", "built", "burn", "business", "cafe", "café", "capital",
  "career", "carbon", "certificat", "chang", "channel", "churn", "client", "climate", "clinic", "cloud",
  "cohort", "commit", "company", "compet", "complian", "consult", "consumer", "contract", "conver",
  "cost", "custom", "dataset", "deadline", "deliver", "demand", "design", "develop", "device", "dilut",
  "discount", "distribut", "doctor", "dollar", "download", "econom", "efficien", "employ", "energy",
  "engag", "engineer", "enterprise", "entrepreneur", "equity", "euro", "expan", "experien", "featur",
  "fintech", "forecast", "founder", "co-founder", "cofounder", "freemium", "fund", "funnel", "goal",
  "grant", "gross", "grow", "grew", "hardware", "headcount", "health", "hire", "hiring", "hundred",
  "inbound", "incubat", "incumbent", "industr", "inflation", "integrat", "interest", "internation",
  "invest", "invoice", "launch", "lawyer", "learning", "legal", "licen", "lifetime", "logistic", "london",
  "machine", "manag", "manufactur", "margin", "market", "mentor", "metric", "milestone", "million",
  "mission", "model", "moment", "monetis", "monetiz", "month", "moat", "network", "nominee", "onboard",
  "operat", "option", "order", "outbound", "paid", "partner", "patent", "patient", "pay", "percent",
  "pilot", "pipeline", "pitch", "platform", "policy", "pool", "pound", "pre-seed", "price", "pricing",
  "problem", "product", "profit", "property", "prototype", "purchas", "qualif", "quarter", "rais",
  "recent", "recruit", "referr", "region", "regulat", "release", "relief", "renew", "research",
  "restaurant", "retail", "retain", "retent", "revenu", "rival", "roadmap", "robot", "round", "runway",
  "saas", "sale", "saving", "scale", "scaling", "school", "sector", "seed", "segment", "sell", "sensor",
  "series", "servic", "share", "shift", "shop", "sign", "software", "sold", "solution", "solv", "spend",
  "spent", "staff", "startup", "start-up", "store", "strateg", "student", "subscri", "supply", "switch",
  "syndicat", "target", "team", "technolog", "thousand", "tier", "timing", "today", "tool", "traction",
  "traffic", "tranche", "trend", "trial", "unit", "universit", "upsell", "usage", "user", "valu",
  "venture", "visitor", "waitlist", "waste", "work", "year",
];

const EXACT = new Set([
  "ai", "ml", "vc", "vcs", "uk", "us", "eu", "b2b", "b2c", "smb", "sme", "smes", "ceo", "cto", "cfo",
  "coo", "mvp", "kpi", "kpis", "mrr", "arr", "gmv", "ltv", "cac", "nps", "asa", "safe", "seis", "eis",
  "hmrc", "spv", "ip", "api", "apis", "app", "apps", "loi", "now", "cap", "lead", "led", "hire", "job",
  "role", "deal", "deals", "cash", "loan", "money", "exit", "plan", "plans", "pain", "need", "data",
  "law", "tax", "run", "ran", "ship", "phd", "lab", "ipo",
]);

const NUMBER_WORDS = new Set([
  "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
  "fifteen", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety", "hundred",
  "thousand", "million", "billion", "dozen", "half", "double", "doubled", "twice", "triple", "tripled",
]);

const STOPWORDS = new Set([
  "about", "above", "across", "after", "again", "against", "also", "always", "another", "anyone",
  "anything", "around", "because", "been", "before", "being", "below", "between", "both", "could",
  "does", "doing", "done", "down", "during", "each", "either", "else", "enough", "even", "ever",
  "every", "everyone", "everything", "first", "from", "have", "having", "here", "into", "just",
  "know", "last", "less", "like", "made", "make", "many", "might", "more", "most", "much", "must",
  "never", "next", "only", "other", "over", "rather", "really", "said", "same", "should", "since",
  "some", "something", "still", "such", "take", "tell", "tells", "than", "that", "their", "them",
  "then", "there", "these", "they", "thing", "things", "think", "this", "those", "though", "through",
  "today's", "together", "tomorrow", "under", "until", "upon", "used", "using", "very", "want",
  "well", "were", "what", "when", "where", "whether", "which", "while", "will", "with", "within",
  "without", "would", "your", "yours", "you're", "we're", "they're", "it's", "that's", "what's",
  "helps", "help", "good", "great", "best", "better", "really", "quite",
]);

function tokens(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\d][\p{L}\d'’-]*/gu) ?? []).map((t) => t.replace(/’/g, "'"));
}

function hasFigure(text: string): boolean {
  return /\d/.test(text) || tokens(text).some((t) => NUMBER_WORDS.has(t));
}

function isTopicWord(token: string): boolean {
  return EXACT.has(token) || STEMS.some((stem) => token.startsWith(stem));
}

function contentWords(text: string): string[] {
  return tokens(text).filter((t) => t.length >= 4 && /\p{L}/u.test(t) && !STOPWORDS.has(t));
}

function sharesWord(text: string, context: string): boolean {
  const key = (w: string) => (w.length >= 5 ? w.slice(0, 5) : w);
  const pool = new Set(contentWords(context).map(key));
  return contentWords(text).some((w) => pool.has(key(w)));
}

function isOffTopic(text: string, context: string): boolean {
  if (hasFigure(text)) return false;
  if (tokens(text).some(isTopicWord)) return false;
  if (context && sharesWord(text, context)) return false;
  return true;
}

// --- Entry points ----------------------------------------------------------------------------

function check(text: string, minWords: number, context: string): GuardFlag | null {
  if (isInstruction(text)) return "injection";
  if (isAbusive(text)) return "abusive";
  const words = letterWords(text);
  if (words.length < minWords) return "too-short";
  if (isNonsense(words)) return "nonsense";
  if (isOffTopic(text, context)) return "off-topic";
  return null;
}

/**
 * Null if the answer is fit to judge; otherwise why it scores 0.
 * `context` is the question plus the company summary: shared words count as on-topic.
 */
export function guardAnswer(answer: string, context = ""): GuardFlag | null {
  return check(answer, MIN_ANSWER_WORDS, context);
}

/** Null if the summary is fit to write questions for; otherwise why not. */
export function guardSummary(summary: string): GuardFlag | null {
  return check(summary, MIN_SUMMARY_WORDS, "");
}

/** The "fix first" line when some answers scored 0 from the guard. */
export function guardPriority(topics: readonly Topic[]): string {
  if (topics.length >= 5) {
    return "None of these answers can be judged yet. Answer each question in 2–4 sentences, with at least one specific number.";
  }
  const names = topics.map((t) => TOPIC_LABELS[t].toLowerCase());
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  const plural = topics.length > 1;
  return `Rewrite your ${plural ? "answers" : "answer"} on ${list} first: as written, ${
    plural ? "they're" : "it's"
  } too short or off-topic to judge. Use 2–4 sentences${plural ? " each" : ""}, with a specific number.`;
}
