# Investor Q&A sparring partner

Rehearse the five questions an angel network, a syndicate, an early-stage VC or an SEIS/EIS fund would ask about your startup, then get transparent, rubric-based feedback on your answers before you apply.

**Unofficial concept.** Built by Richie Carter with Claude Code as an idea for ThatRound. Not affiliated with or endorsed by ThatRound. No ThatRound code, data or brand assets are used.

- Live: https://thatround-concept.vercel.app
- Source code: https://github.com/pigeoncoder1/thatround-concept

## What it does

1. **Brief.** Paste a short company summary (about 100 words), set the stage and raise, and pick an investor type. The app shows that investor's lens: what they care about and their angle on each of five topics (traction, why now, team, valuation and terms, use of funds). The model is given exactly that lens.
2. **Questions.** You get one question per topic, asked the way that investor type would ask it. A syndicate lead asks who else is committed and what goes in the deal memo; an SEIS/EIS fund asks about advance assurance and qualifying spend; an early-stage VC asks about growth rate, retention and defensibility.
3. **Feedback.** Each answer is scored 0–2 on five criteria (direct, specific, evidence, investor lens, concise), so every answer is out of 10 and overall readiness is out of 100. Each answer also gets one line on **what the investor still doesn't know** and one concrete fix, plus a "fix first" priority for the whole set. The rubric is shown on screen.
4. **In-browser checks.** Alongside the judge, deterministic checks with no AI count words against a 70-word target, pick out and highlight the figures in each answer, and flag filler words. These always reflect exactly what you typed.
5. **Prep sheet.** A one-page plain-text sheet (questions, your answers, gaps and fixes) to copy or download.

## Try it in two minutes

1. Click **Load example startup** (Crumbcast, a fictional food-waste startup).
2. Pick **Syndicate** and click **Get my questions**.
3. Click **Fill example answers**, then **Score my answers**.
4. Read the "what the investor still doesn't know" lines, then click **Practise for another investor type**, pick **SEIS/EIS fund** and compare the questions and scores.

## What's real and what's sample

- **Real:** the whole flow, the investor-type lenses, the scoring rubric, validation, the in-browser checks, the readiness maths and the prep sheet.
- **Sample data:** Crumbcast and all its figures are fictional, and labelled "Sample data" in the app.
- **AI:** with live AI on, questions and feedback are written by Claude Haiku and labelled "Live · Claude Haiku". With live AI off or unavailable, the app serves pre-written questions and feedback for Crumbcast, one set per investor type, labelled with the reason it's a sample. Sample feedback was written for Crumbcast's example answers, and the app says so if you typed your own.
- No database, accounts or analytics. Everything lives in React state in your browser tab and is gone when you close it.

## Live AI

All AI calls go through `lib/live-ai.ts` (copied unchanged from a safeguarded template) via two Route Handlers, `app/api/questions` and `app/api/feedback`. The system prompts and rubric are fixed in server code (`lib/prompts.ts`, `lib/investors.ts`). The browser sends only validated, length-limited fields: the summary (up to 800 characters), company name, stage, raise, investor type, and the five questions and answers (up to 400 characters each). It never sends a prompt, model name or token limit. Model replies are parsed as strict JSON; anything malformed falls back to the labelled sample.

Environment variables (see `.env.example`):

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Read on the server only, never sent to the browser. Without it, the app serves samples. |
| `LIVE_AI` | Kill switch: set `LIVE_AI=false` to serve samples even if a key is set. |
| `AI_MODEL` | Defaults to `claude-haiku-5-5`. |
| `AI_MAX_TOKENS` | Output cap per call, default 800 (allowed 64–1500). |
| `AI_RATE_LIMIT_PER_HOUR` | Live requests per visitor IP per hour, default 10. A full practice round uses two. |
| `AI_INSTANCE_LIMIT_PER_HOUR` | Live requests per server instance per hour, default 200. |
| `AI_MAX_INPUT_CHARS` | Backstop cap on prompt length, default 4000. The feedback prompt is built to stay under it. |

Rate limits are in memory, so they apply per server instance and reset on a cold start; the real ceiling on spend is the monthly limit on the API key's workspace. Every failure (no key, kill switch, rate limit, refusal, API error, empty or unreadable reply) returns the labelled sample instead of an error, and never leaks error details. Set the variables in the Vercel project settings, then redeploy. Never commit a `.env` file.

## Run it locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000. Without `ANTHROPIC_API_KEY` set, it runs in sample mode.

## Limitations and next steps

- The lenses are generalisations of four investor types. Real funds and networks differ, so a next step would be tailoring questions to a specific investor's published criteria.
- The judge is a single LLM pass with no calibration set. Running it against a small set of answers scored by real investors, and tracking agreement, would show how far to trust it.
- No follow-up questions yet: a real investor pushes back on a weak answer. A second round that probes the weakest answer would make it feel more like a meeting.
- Not tax or legal advice: SEIS/EIS questions prompt founders to check their position, and the app deliberately states no HMRC limits.
- Nothing is saved between visits.
