/**
 * Sample data for a fictional startup, Crumbcast. Used when live AI is off or unavailable, and
 * for the "Load example startup" and "Fill example answers" buttons. Every sample shown in the
 * UI is labelled as a sample, and is only ever shown as being about Crumbcast.
 */
import type { InvestorType, Stage, Topic } from "./investors";
import type { FeedbackSet, QuestionSet } from "./schema";

export const SAMPLE_STARTUP: { company: string; stage: Stage; raising: string; summary: string } = {
  company: "Crumbcast",
  stage: "pre-seed",
  raising: "£400k",
  summary:
    "Crumbcast helps independent cafés and bakeries cut food waste. It connects to their till system, forecasts tomorrow's demand for each item using sales history, weather and local events, and tells the baker how many of each to make. We're two full-time founders: a former bakery operations manager and an ML engineer. We have 31 paying sites in Manchester and Leeds at £59 a month, and waste is down 22% on average across our first ten sites. We're raising £400k to reach 150 sites and hire a sales lead.",
};

/** One founder's stock answers, deliberately mixed in quality so the feedback has something to say. */
export const SAMPLE_ANSWERS: Record<Topic, string> = {
  traction:
    "We have 31 paying sites across Manchester and Leeds at £59 a month, so about £1.8k MRR. We've grown from 8 sites in June. Across our first ten sites, waste is down 22% on average, measured against their own till data for the previous three months.",
  "why-now":
    "Food costs have gone up a lot and margins are really tight for independents, so waste matters more than ever. Also cloud till systems now have open APIs, which wasn't really the case a few years ago.",
  team:
    "I ran operations for a 12-site bakery chain for six years, so I've lived this problem. My co-founder Sam built demand forecasting models at a grocery delivery company. We're both full-time and we'd like to hire a sales lead next.",
  valuation:
    "We're raising £400k on an ASA. We think a £3.5m cap is fair given our traction and what we've seen other startups raise at.",
  "use-of-funds":
    "Mostly hiring: a sales lead and a second engineer, plus some marketing. It should give us about 18 months of runway and get us to 150 sites.",
};

const normalise = (text: string) => text.replace(/\s+/g, " ").trim();

/**
 * True only when all five answers are exactly Crumbcast's example answers. Pre-written feedback
 * may be shown next to answers only in that case: never next to a founder's own text.
 */
export function isExampleAnswers(answers: Partial<Record<Topic, string>>): boolean {
  return (Object.keys(SAMPLE_ANSWERS) as Topic[]).every(
    (t) => typeof answers[t] === "string" && normalise(answers[t]) === normalise(SAMPLE_ANSWERS[t]),
  );
}

export const SAMPLE_QUESTIONS: Record<InvestorType, QuestionSet> = {
  "angel-network": {
    questions: [
      {
        topic: "traction",
        question: "If I rang three of your 31 café owners tomorrow, what would they say Crumbcast has changed for them?",
        why: "Whether customers value it enough to vouch for it.",
      },
      {
        topic: "why-now",
        question: "What made you leave bakery operations to start this now, rather than five years ago?",
        why: "Founder motivation and the moment behind the decision.",
      },
      {
        topic: "team",
        question: "On paper neither of you has a sales background: who closed the 31 sites, and what help would you want from angels who've run food businesses?",
        why: "Coachability, and who owns sales before the hire.",
      },
      {
        topic: "valuation",
        question: "Does the round qualify for SEIS or EIS, and have you applied to HMRC for advance assurance?",
        why: "Most UK angels expect tax relief on an early cheque.",
      },
      {
        topic: "use-of-funds",
        question: "If the £400k takes longer to raise than planned, how long can you keep going, and what would you cut first?",
        why: "The risk to their personal money if things slip.",
      },
    ],
  },
  syndicate: {
    questions: [
      {
        topic: "traction",
        question: "How much of the £400k is already committed or soft-circled, and who are those investors?",
        why: "Backers follow momentum and a credible lead.",
      },
      {
        topic: "why-now",
        question: "In two sentences, why does Crumbcast need to exist now? That's the paragraph our backers will read in the deal memo.",
        why: "Whether the lead can sell the thesis to busy backers.",
      },
      {
        topic: "team",
        question: "What's the biggest gap in the team that I'll have to explain to backers, and how are you covering it until you hire?",
        why: "Risks the lead must disclose in the memo.",
      },
      {
        topic: "valuation",
        question: "Why an ASA at a £3.5m cap rather than a priced round, and can you take a nominee on the cap table?",
        why: "Whether the terms and structure work for a syndicate vehicle.",
      },
      {
        topic: "use-of-funds",
        question: "Which milestones will this money hit that would let your next round be priced well above a £3.5m cap?",
        why: "Backers want a visible path to a markup.",
      },
    ],
  },
  "early-stage-vc": {
    questions: [
      {
        topic: "traction",
        question: "Going from 8 to 31 sites since June is promising, but what are monthly churn and revenue retention across those sites?",
        why: "Growth rate and retention matter more than totals.",
      },
      {
        topic: "why-now",
        question: "What market shift makes a venture-scale outcome possible now, rather than another small software tool for cafés?",
        why: "Whether the timing supports a fund-returning outcome.",
      },
      {
        topic: "team",
        question: "If a till provider builds demand forecasting as a feature next year, why does your team still win?",
        why: "Defensibility, and whether this team has an edge.",
      },
      {
        topic: "valuation",
        question: "Why raise £400k rather than a larger round, and what ownership would a lead get at a £3.5m cap?",
        why: "Round size, ownership and how the price sets up a seed.",
      },
      {
        topic: "use-of-funds",
        question: "When this money runs out, which revenue and growth numbers will make Crumbcast an obvious seed investment?",
        why: "The milestones this round has to buy.",
      },
    ],
  },
  "seis-eis-fund": {
    questions: [
      {
        topic: "traction",
        question: "Beyond 31 sites, what shows Crumbcast is a growing business with real risk to capital, rather than a stable lifestyle company?",
        why: "The risk-to-capital test shapes what they can back.",
      },
      {
        topic: "why-now",
        question: "Why does the company need this money now, and what growth stalls without it?",
        why: "The money must fund growth, not just keep the lights on.",
      },
      {
        topic: "team",
        question: "Who will handle the SEIS/EIS compliance statements and investor certificates after the round closes?",
        why: "Slow paperwork delays their investors' tax relief.",
      },
      {
        topic: "valuation",
        question: "Do you have HMRC advance assurance for this round, and how will you split it between SEIS and EIS?",
        why: "Qualifying status decides whether they can invest at all.",
      },
      {
        topic: "use-of-funds",
        question: "Can you show that every pound goes on qualifying activity, and roughly when it will be spent?",
        why: "SEIS and EIS money must be used on qualifying activity within time limits.",
      },
    ],
  },
};

/**
 * Feedback on SAMPLE_ANSWERS through each lens. "Specific", "Evidence" and "Concise" depend only on
 * the answer, so they stay the same across investor types; "Direct" and "Investor lens" change
 * because each investor asked a different question.
 */
export const SAMPLE_FEEDBACK: Record<InvestorType, FeedbackSet> = {
  "angel-network": {
    answers: [
      {
        topic: "traction",
        scores: { direct: 1, specific: 2, evidence: 2, lens: 1, concise: 2 },
        gap: "How customers describe the change in their own words, and whether any would vouch for you.",
        fix: "Open with one named café's result and a line they said, then give the 31-site numbers.",
      },
      {
        topic: "why-now",
        scores: { direct: 0, specific: 0, evidence: 0, lens: 1, concise: 2 },
        gap: "Your personal reason for starting now, and the moment you decided to leave your job.",
        fix: "Lead with the moment you decided to go full-time, then one figure on how food costs have moved.",
      },
      {
        topic: "team",
        scores: { direct: 1, specific: 2, evidence: 1, lens: 2, concise: 2 },
        gap: "Who closed the 31 sites, and what help you'd want from angels beyond the cheque.",
        fix: "Say who sells today and name one introduction or skill an angel with hospitality experience could give you.",
      },
      {
        topic: "valuation",
        scores: { direct: 0, specific: 1, evidence: 0, lens: 0, concise: 2 },
        gap: "Whether the round qualifies for SEIS or EIS relief, which many angels will ask about first.",
        fix: "State your advance assurance status and how much of the round is SEIS, then justify the cap.",
      },
      {
        topic: "use-of-funds",
        scores: { direct: 0, specific: 1, evidence: 0, lens: 1, concise: 2 },
        gap: "Your runway today without new money, and your plan if the round is slow.",
        fix: "Give months of runway now, the cost of each hire, and what you'd pause first.",
      },
    ],
    priority:
      "Sort out SEIS/EIS advance assurance and say so up front: for an angel network it decides whether many members can invest at all.",
  },
  syndicate: {
    answers: [
      {
        topic: "traction",
        scores: { direct: 0, specific: 2, evidence: 2, lens: 0, concise: 2 },
        gap: "How much of the £400k is committed, by whom, and whether anyone will lead.",
        fix: "Add one line on commitments so far, even if it's 'none yet, two angels in diligence'.",
      },
      {
        topic: "why-now",
        scores: { direct: 1, specific: 0, evidence: 0, lens: 1, concise: 2 },
        gap: "What waste costs a typical café in pounds, and why tills make it fixable now.",
        fix: "Rewrite as two memo-ready sentences: the cost of the problem in pounds, then the change that makes it solvable.",
      },
      {
        topic: "team",
        scores: { direct: 1, specific: 2, evidence: 1, lens: 1, concise: 2 },
        gap: "Who covers sales until the hire, what the hire costs, and when it happens.",
        fix: "Name the gap plainly (a commercial lead), who covers it now, and the month you'll hire.",
      },
      {
        topic: "valuation",
        scores: { direct: 0, specific: 1, evidence: 0, lens: 0, concise: 2 },
        gap: "Why an ASA over a priced round, its discount and long-stop date, and whether a nominee is fine.",
        fix: "Give the full terms (cap, discount, long-stop), two comparable rounds, and confirm a nominee works.",
      },
      {
        topic: "use-of-funds",
        scores: { direct: 1, specific: 1, evidence: 0, lens: 1, concise: 2 },
        gap: "What revenue 150 sites means, and why that justifies a higher valuation next time.",
        fix: "Turn 150 sites into MRR (about £8.9k at today's price) and the growth rate a seed investor would expect.",
      },
    ],
    priority:
      "Line up a lead or early commitments before you apply: a syndicate lead's first question is who else is in, and your answers don't say.",
  },
  "early-stage-vc": {
    answers: [
      {
        topic: "traction",
        scores: { direct: 0, specific: 2, evidence: 2, lens: 1, concise: 2 },
        gap: "Monthly churn, revenue retention, and whether any site has cancelled since June.",
        fix: "Add churn and retention for the 31 sites, and give month-on-month growth rather than totals.",
      },
      {
        topic: "why-now",
        scores: { direct: 1, specific: 0, evidence: 0, lens: 1, concise: 2 },
        gap: "How big the market is beyond independent cafés and bakeries, and where you expand next.",
        fix: "Size the segment you can reach in pounds and name the next customer type after independents.",
      },
      {
        topic: "team",
        scores: { direct: 0, specific: 2, evidence: 1, lens: 0, concise: 2 },
        gap: "Why a till provider can't copy this, and what edge you build with every new site.",
        fix: "Explain what compounds with each site (forecast accuracy, data, integrations) that a till provider lacks.",
      },
      {
        topic: "valuation",
        scores: { direct: 1, specific: 1, evidence: 0, lens: 0, concise: 2 },
        gap: "Why £400k is enough to reach seed milestones, and what ownership a lead would get.",
        fix: "Link the round size to the milestones it buys, and state the ownership a lead investor would take.",
      },
      {
        topic: "use-of-funds",
        scores: { direct: 1, specific: 1, evidence: 0, lens: 0, concise: 2 },
        gap: "The revenue, growth rate and churn you expect at 150 sites, not just the site count.",
        fix: "State target MRR, monthly growth and churn at month 18, and why that clears a seed bar.",
      },
    ],
    priority:
      "Show growth rate and retention, not totals: an early-stage VC needs evidence this can become a venture-scale company, and the answers stop at 31 sites.",
  },
  "seis-eis-fund": {
    answers: [
      {
        topic: "traction",
        scores: { direct: 1, specific: 2, evidence: 2, lens: 1, concise: 2 },
        gap: "Your growth plan beyond 150 sites, which shows the company aims to grow rather than stay small.",
        fix: "Add a three-year growth target and the hires behind it, to show genuine risk to capital.",
      },
      {
        topic: "why-now",
        scores: { direct: 0, specific: 0, evidence: 0, lens: 0, concise: 2 },
        gap: "What growth stalls without this money, and how long you can run today.",
        fix: "Say what you can't do without the round, such as hiring sales, and your current runway.",
      },
      {
        topic: "team",
        scores: { direct: 0, specific: 2, evidence: 1, lens: 0, concise: 2 },
        gap: "Who will file compliance statements and get investors their certificates after the round closes.",
        fix: "Name who owns compliance (a founder plus your accountant) and when the paperwork will be done.",
      },
      {
        topic: "valuation",
        scores: { direct: 0, specific: 1, evidence: 0, lens: 0, concise: 2 },
        gap: "Whether HMRC advance assurance is in place, and how the £400k splits between SEIS and EIS.",
        fix: "State your advance assurance status first, and check with an adviser that your ASA terms meet HMRC's conditions.",
      },
      {
        topic: "use-of-funds",
        scores: { direct: 1, specific: 1, evidence: 0, lens: 1, concise: 2 },
        gap: "A spend breakdown by category and month showing it all goes on qualifying activity.",
        fix: "Give a simple table of hires, marketing and product, with amounts and the months they're spent.",
      },
    ],
    priority:
      "Lead with advance assurance and a qualifying spend plan: an SEIS/EIS fund can't invest until those are clear, however good the business is.",
  },
};
