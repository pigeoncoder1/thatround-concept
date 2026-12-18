/**
 * Deterministic, in-browser checks on an answer. No AI: these always reflect exactly what the
 * founder typed, so they stay meaningful even when the judge's feedback is a sample.
 */
import { wordCount } from "./investors";

export const TARGET_WORDS = 70;

const FILLER = [
  "a lot",
  "basically",
  "cutting-edge",
  "disruptive",
  "game-changing",
  "hopefully",
  "huge",
  "i believe",
  "i think",
  "kind of",
  "leverage",
  "massive",
  "maybe",
  "potentially",
  "probably",
  "really",
  "revolutionary",
  "seamless",
  "sort of",
  "synergy",
  "very",
  "we believe",
  "we think",
  "world-class",
];

const NUM = String.raw`\d(?:[\d,.]*\d)?`;
const FIGURE = new RegExp(
  String.raw`[£$€]\s?${NUM}(?:\s?(?:k|m|bn)\b)?|\b${NUM}(?:\s?(?:%|k\b|m\b|bn\b|x\b))?`,
  "gi",
);

export type AnswerChecks = {
  words: number;
  overTarget: boolean;
  figures: string[];
  filler: string[];
};

/** Splits an answer into plain and figure segments, so the UI can highlight what it counted. */
export function splitFigures(answer: string): Array<{ text: string; figure: boolean }> {
  const parts: Array<{ text: string; figure: boolean }> = [];
  let last = 0;
  for (const match of answer.matchAll(FIGURE)) {
    const index = match.index ?? 0;
    if (index > last) parts.push({ text: answer.slice(last, index), figure: false });
    parts.push({ text: match[0], figure: true });
    last = index + match[0].length;
  }
  if (last < answer.length) parts.push({ text: answer.slice(last), figure: false });
  return parts;
}

export function checkAnswer(answer: string): AnswerChecks {
  const words = wordCount(answer);
  const figures = Array.from(new Set((answer.match(FIGURE) ?? []).map((f) => f.trim()))).slice(0, 8);
  const lower = ` ${answer.toLowerCase().replace(/[^a-z0-9'\- ]+/g, " ")} `;
  const filler = FILLER.filter((phrase) => lower.includes(` ${phrase} `));
  return { words, overTarget: words > TARGET_WORDS, figures, filler };
}
