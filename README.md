# RISA Growth Center — Sponsorship Command Center

**Challenge B: Sponsorship Growth.** Goal: maximise sponsorship **cash collected before the fest**.
Built by Hemant Rajhans (IIT Madras) for the RISA Labs Growth APM assignment.

**Live product:** https://risa-growth-center-tan.vercel.app

**Code:** https://github.com/Hemant-25-rajhans/Risa_Growth_Center

The app is the team's operating console for sponsorship. It has five parts:
- **Measure:** funnel, KPIs vs targets, cash vs signed value.
- **Diagnose:** campaign signals, bottlenecks, collections aging.
- **Decide:** rule-based scale / change / stop, plus a cash projection.
- **Execute:** campaigns, deals, payments and tasks, all with saved edits.
- **AI Growth Analyst:** a Gemini copilot that answers only from the live data and drafts actions for you to confirm.

## Contents

1. [Why cash collected, and why this framing](#1-why-cash-collected-and-why-this-framing)
2. [What is real data, what is simulated, what is assumed](#2-what-is-real-data-what-is-simulated-what-is-assumed)
3. [Key findings from the provided data](#3-key-findings-from-the-provided-data-as-of-20-apr-2025)
4. [Growth strategy (summary of the 3 slides)](#4-growth-strategy-summary-of-the-3-slides)
5. [Product](#5-product)
6. [Setup](#6-setup)
7. [Tools used](#7-tools-used)
8. [Testing done](#8-testing-done)
9. [Known limitations](#9-known-limitations)
10. [Model appendix (detail behind the slides)](#10-model-appendix-detail-behind-the-slides)
    - [A1. Full funnel and how to reproduce each row](#a1-full-funnel-and-how-to-reproduce-each-row)
    - [A2. Every assumption, with its source](#a2-every-assumption-with-its-source)
    - [A3. Bet scores and CR-weeks](#a3-bet-scores-and-cr-weeks)
    - [A4. Payment-terms test design](#a4-payment-terms-test-design)
    - [A5. Sensitivity and downside](#a5-sensitivity-and-downside)
    - [A6. Shaastra evidence: what it supports and what it does not](#a6-shaastra-evidence-what-it-supports-and-what-it-does-not)
    - [A7. Risks per bet and review rules](#a7-risks-per-bet-and-review-rules)
    - [A8. Sources](#a8-sources)
    - [A9. Glossary and the reason behind every threshold](#a9-glossary-and-the-reason-behind-every-threshold)

**Method in one line.** I used RISA's dataset to form the growth hypotheses, checked them against Shaastra 2026's sponsorship outcomes, and revised the assumptions and ranking from what I found. Where the evidence could not establish an uplift, I kept it as an assumption and designed a test.

---

## 1. Why cash collected, and why this framing

- The brief scores *cash collected before the festival*. It does not score signed value.
- The provided data shows **₹22.4L confirmed** across 24 partnerships. But:
  - 4 of those deals are **in-kind (₹2.4L)**, so the cash value is **₹20.0L**.
  - The dataset itself says confirmed value "is not proof of bank receipt".
- So the metric we steer by is **cash received before the fest**. Its guardrail is **share of confirmed cash value still unpaid on fest day**.

**Business equation**

> Cash before fest = Σ over segments (prospects × meeting rate × proposal rate × win rate × avg deal × cash share × share paid before fest)

**Evidence from Shaastra, IIT Madras (the author's experience)**
- Shaastra raised about ₹1.7Cr in sponsorship; about ₹1.3Cr (76%) arrived before the fest. Late payers were admin-routed sponsors and long-standing partners.
- Sponsors that renew every year get less follow-up and build up arrears. One paid about ₹20L of 3–4 years' dues in a single payment.
- PSUs sign proposals early but pay late, because approvals pass through many layers.
- MoUs usually ask for 50% before the event. The team accepts 50–75%; 100% is preferred.
- Team motivation drops after the fest, so cash not collected by then is hard to recover.

These observations drive the strategy and the simulated payment behaviour. They are **reported experience, not data from the provided files**.

---

## 2. What is real data, what is simulated, what is assumed

Every KPI in the UI carries one of these labels. The copilot uses the same labels.

| Label | Contents |
|---|---|
| **Source data** | Provided `Sponsor_Dataset.xlsx`: brands (180), contacts (270), 6 campaigns, interactions (950 after dedup), brand qualification history (433), opportunities (58), opportunity stage history (228), activations (3), targets (2 versions). |
| **Simulated** | `payment_schedule` and the seed rows of `payments_received` (`is_simulated = true`). The dataset has **no receipts**. Terms: **50% advance within 14 days of confirmation, balance due 10 Apr** (2 days before the fest), per Shaastra MoU practice. Behaviour by originating channel (fixed seed 42): warm intros pay the advance on time 75% of the time and the balance before the fest 40%; creator referrals 85% / 55%; inbound 90% / 70%. Net result: **₹14.2L of ₹20.0L (71%) collected before the fest**, close to Shaastra's ~76%. |
| **Assumption** | Campaign budgets and spend (not in the data); cash goal **₹17.5L** and signed-value goal **₹26L** (28 partnerships × ₹93k average; ~83% cash; 80% of cash collected pre-fest); stage win probabilities (prospecting 0.10, contacted 0.15, proposal 0.35, negotiating 0.55); probability of collecting an overdue tranche before the fest (0.6); decision thresholds. |
| **User-edited** | Every change made in the app: new stage versions, recorded payments, campaign edits, tasks, targets. Each is persisted in Supabase and written to `change_log`. |

### Data-quality handling (from the dataset's own guidance)

- **Exact import-retry duplicates removed**, matched on stable ID: 3 interactions, 1 qualification version, 2 opportunity versions.
- **Snapshots** are taken at the **end of the selected day in IST**. History tables use the **latest version on or before that date**, and history states are never summed. A later outcome never leaks into an earlier snapshot.
- **Different populations are kept apart:** outreach attempts, contacts, responding brands, qualified brands, opportunities and confirmed partnerships. A repeated attempt is not a new brand.
- **A reply is not qualification**, and **confirmed value is not cash**.
- **Attribution:** a deal belongs to the campaign it originated from; interactions keep their own campaign. Activation links are associations, not causal uplift.

---

## 3. Key findings from the provided data (as of 20 Apr 2025)

| Campaign | Brands touched | Meetings | Opps | Won | Win % | Confirmed |
|---|---|---|---|---|---|---|
| Warm Partner Introductions | 8 | 8 | 9 | 8 | 89% | ₹7.85L |
| Creator Network Referrals | 19 | 15 | 9 | 9 | 100% | ₹7.85L |
| Partner Interest Form (inbound) | 17 | 13 | 7 | 7 | 100% | ₹6.70L |
| Brand Discovery Email (cold) | 91 | 7 | 11 | 0 | 0% | — |
| Brand Leader LinkedIn (cold) | 37 | 10 | 12 | 0 | 0% | — |
| Past Conversation Revival | 20 | 7 | 10 | 0 | 0% | — |

- **All 24 confirmed deals came from warm or inbound channels.** The three cold channels touched 148 brands, produced 33 opportunities and won none.
- **Targets:** qualified brands 60 vs the revised goal of 55 (beat). Confirmed partnerships 24 vs 28 (86%).
- **Open pipeline: ₹14.4L across 26 deals,** all from cold channels. Weighting it by each campaign's own record drops it to ₹3.5L.
- **Cash** (simulated): ₹14.2L collected before the fest against the ₹17.5L goal (assumption). ₹5.8L was overdue on 10 Apr.

---

## 4. Growth strategy (summary of the 3 slides)

**How the sources are layered.** The model and slides are built on the provided CampusFest data. Shaastra (IIT Madras) evidence backs each assumption the dataset can't answer. Every number carries a tag:
- **D**: provided CampusFest 2025 dataset (source data)
- **S**: Shaastra 2026 benchmark, from the author's CR team records (sponsor list, retention sheet, core applications)
- **A**: assumption

Shaastra's **ratios and lessons** are used, never its rupee amounts. CampusFest's average deal is about ₹93k; Shaastra's is ₹4–5L.

**Two targets, two time frames.** The dashboard's ₹17.5L cash goal is a replay goal for the provided 2025 data. The slide target (**₹21.8L base / ₹48.1L stretch**) is for the next edition, 12–13 April, run with the bets below. Both are in `lib/config.js` (`NEXT_EDITION_PLAN`), so the copilot can answer about either and says which it is using.

### Slide 1 — How high can I aim? (cash collected before the fest, Chennai)

**Why Chennai:**
- About 30% of India's automobile industry, and Tamil Nadu makes about 40% of India's EVs (sources: Wikipedia, *Automotive industry in Chennai*; Down To Earth).
- India's SaaS hub: Zoho, Freshworks and Postman (source: Inc42).
- So mobility and tech budgets sit next door.
- **The author:** Co-Curricular Affairs Secretary at IIT Madras, the top decision-maker for Shaastra; signed a ₹2Cr deal for IITM, part of which goes to a fest.

**Business equation:**

> cash before fest = Σ sources (prospects × meeting rate × proposal rate × win rate × avg deal × (1 − in-kind share) × share paid before the fest)

**Model** (`model/target_model.py`; base = 12-week window as in 2025 / **stretch = ₹48.1L, conditional on a 20-week runway**). Win rate is measured on decided deals and applied after the meeting and proposal rates; see [A1](#a1-full-funnel-and-how-to-reproduce-each-row).

| Source | Prospects | Meet · proposal · win | Avg deal | Pre-fest ₹L | Basis |
|---|---|---|---|---|---|
| Renewals of 2025's 24 partners | 24 / 24 | 100 · 95 · 50% / 65% | ₹93k / ₹1.07L | 7.6 / 12.7 | S: Shaastra retention 48.5%; upgrades +20% in its 2027 plan |
| Warm intros: partners, alumni, placement cell | 12 / 25 | 90 · 85 · 70% / 80% | ₹98k / ₹1.05L | 4.8 / 13.2 | D: 8 of 9 decided won, haircut |
| Creator and community referrals | 20 / 35 | 79 · 60 · 75% / 85% | ₹87k / ₹95k | 4.7 / 11.0 | D: 9 of 9 decided won, haircut |
| Inbound partner page | 17 / 30 | 76 · 54 · 80% / 90% | ₹96k / ₹1.0L | 4.1 / 9.1 | D: 7 of 7 decided won, haircut |
| Rival-fest sponsor list | 30 / 50 | 25 · 60 · 25% / 35% | ₹90k / ₹1.0L | 0.8 / 2.2 | A (untargeted cold won 0 of 23) |
| **Total** | **103 / 164** | **32 / 58 deals** | ₹93k avg | **21.8 / 48.1** | |

Further inputs:
- **Funnel (base):** 103 prospects → 71 meetings → 53 proposals → 32 deals → ₹29.5L signed → ₹26.2L cash (11% in-kind, D) → ₹21.8L before the fest (83%; Shaastra collected 76% before its fest, S).
- **Share paid before the fest:** without payment terms, renewals pay 65% before the fest and new deals 76%. At Shaastra, admin-routed and long-standing sponsors paid late (S).

Checks:
- **Bottom-up:** every rate comes from the 2025 data, cut 10–30 points for small samples.
- **Top-down:** signed value +32% on 2025. Shaastra's plan is +20% (₹166L → ₹199.7L); the gap is renewals, which 2025 never ran.
- **Capacity:** 71 of 144 meetings (4 owners × 3 a week × 12 weeks).
- **Downside:** with 40% renewals, no payment terms and the rival list at 0, the result is ₹17.0L, still above 2025's simulated ₹14.2L. Renewal rate ±10 points = ±₹1.5L.

**Who pays and why:**
- **Food and consumer brands** (12 of 24 partners): trial and sampling.
- **Mobility/EV** (5): test rides.
- **Education and media** (7): sign-ups and reach.
- **Tech employers** (new; S): hiring and problem statements.

**Pick and price:**
- **Selection criteria:** audience fit; delivery under 30% of the fee (A, a proposed cutoff to be set with the Finance team; see [A2](#a2-every-assumption-with-its-source)); a 50% advance before 10 April (S); a warm route.
- **Tiers:** Title ₹1.5L+, Platinum ₹1–1.5L, Gold ₹60k+ (D).
- **Top assets only at Title.** Shaastra gave arches away at ₹9–10L (S).

### Slide 2 — Five ranked bets

**Framework.** Score = (expected pre-fest ₹ − budget) ÷ CR-weeks; the win probability is already inside the ₹.
- **Gate:** net-positive after delivery cost. At Shaastra, CAT paid ₹15.4L but its event cost about ₹12L (S).
- **CR-weeks** = meetings ÷ 3 a week + setup (A); see [A3](#a3-bet-scores-and-cr-weeks).
- **Execution order:** cost of delay, so renewals and the runway start first.

| # | Bet | ₹L base / stretch | Cost · CR-weeks · when | Test → KPI | Score |
|---|---|---|---|---|---|
| 1 | Payment-linked deliverables + fewer slabs | +2.9 / +9.7 (modelled, inside rows) | ₹0 · 2 · week 0 | Split 12 proposals → cash in 14 days per proposal; guardrail: sign rate ([A4](#a4-payment-terms-test-design)) | 1.5 |
| 2 | Warm-intro engine (partners, alumni, placement cell, creators) | 9.4 / 24.1 | ₹35k · 9.9 · weeks 1–12 | 2 asks per partner → intros a week, meet % | 0.9 |
| 3 | Renewals with ROI report + 2-year MoU | 7.6 / 12.7 | ₹10k · 10 · weeks 1–6 | ROI report in week 1 → 18 of 24 met by week 3 | 0.7 |
| 4 | New logos: public tier page + rival-fest list | 4.8 / 11.2 | ₹8k · 8.8 · weeks 1–12 | Qualified forms a week, list meeting rate | 0.5 |
| 5 | Start 5 months out, not 12 weeks | 0 / +16.3 (modelled, inside rows) | ₹0 · 4 · November start | 10 proposals out by 15 Jan | stretch |

**Overlap.** The +₹2.9L and +₹16.3L are modelled uplifts to be tested, not observed results. Rows 2–4 add up to ₹21.8L. Bets 1 and 5 raise cash inside them, so they are not added again. Total budget: ₹53k.

**Double down / deprioritise / reject**
- **Double down on 1–3:** ₹17.0L of the ₹21.8L base.
- **Deprioritise:** bet 4, capped at 30 list prospects; bet 5, run only if the team is staffed by 1 Nov; **PSU/bank outreach**, unless the contacts are already warm. Shaastra 2026's broad PSU outreach converted only BHEL (₹1L, S). This is a priority call for this campaign, not proof that PSUs never pay: large anchored deals through established relationships are a separate track.
- **Reject:**
  - mass cold email and LinkedIn (0 of 23 won; all 26 deals still open at the end of 2025 were cold, D)
  - custom events per sponsor (6 custom hackathons overloaded Shaastra's events team, S)
  - in-kind counted as revenue (₹10.7L in kind, ₹1.4L of real savings, S)

### Slide 3 — How I'll know

**Calendars:**
- **Base (12 weeks, as in 2025):** pitching from 20 Jan → MoUs by mid-March → 50% advance within 14 days of signing → balance by 10 April → fest 12–13 April.
- **Stretch (20 weeks):** adds November prep (slabs, deck, lead list) and December renewals and intros, then the same January–April path.

| Bet | Variable · early signal | Scale if → do | Change if → do | Stop if → do |
|---|---|---|---|---|
| 1 Terms | Cash in 14 days per proposal · 6 proposals by week 4 | More cash per proposal than old terms, sign rate within 10 points → all deals | 2 of 6 refuse → 30% advance + bonus | Less cash per proposal than old terms after 12 → old terms |
| 2 Intros | Intros a week · by week 3 | ≥3 a week, ≥60% meet → add alumni list | <1 a week → core team asks in person | <30% won of 5 decided → review loss reasons, then decide |
| 3 Renewals | Renewal rate · 18 of 24 met by week 3 | ≥60% by week 6 → pitch upgrades | <50% by week 6 → core calls the top 10 | Dues 7+ days late → 75% advance |
| 4 New logos | Qualified meetings · weeks 2–4 | ≥2 a week → boost the page | <40% qualified → change the form | 0 won of 5 decided → review reasons, then close the list |
| 5 Runway | Proposals out · 10 by 15 Jan (stretch) | On track → full stretch plan | Behind → move bet 4's owner to bet 3 | Not staffed by 1 Nov → base plan only |

**Guardrails and denominators**
- **Guardrails:** accept a lower sign rate only if cash per proposal rises; delivery cost under 30% of the fee (set with Finance); no top-tier asset below its tier.
- **Stop rules are review triggers.** Five decided deals is a small sample: the loss reasons decide the next action.
- **Denominators:** every win rate uses decided deals (won + lost + withdrawn).

The campaign signal rules in `lib/config.js` use the same thresholds:
- stop or change at 5+ opportunities with 0 won, or a win rate under 30% on 5+ decided deals;
- scale at a 50%+ win rate with 3+ wins.

---

## 5. Product

### Screens

| Screen | What it does |
|---|---|
| **Overview** | KPIs vs targets, each with a provenance tag; a projection of cash before the fest (collected + expected from unpaid tranches + expected advances from open pipeline); the distinct-brand funnel; a weekly trend; campaign signals; and a "Needs attention" list (overdue payments, failing campaigns, stalled deals). |
| **Campaigns** | Full funnel per campaign, win rate, pipeline, cash, collection rate, budget/spend, cost per deal, weakest step, signal and reasons. Edit status, budget, spend and notes; add a task. |
| **Pipeline** | All opportunities with stage counts. Change a stage or value: each change adds a **new history version** with an effective date, so nothing is overwritten. Record payments and add tasks. |
| **Collections** | Payment tranches (advance and balance): paid, unpaid, overdue days, aging chart. Record payments; one click creates a follow-up task. |
| **Tasks** | Kanban board (to do / in progress / blocked / done), with owners, due dates, priority and links to deals or campaigns. Tasks drafted by the AI are marked as such. |
| **Data & assumptions** | Provenance table, definitions, coverage counts, change log, and **Restore original data**, which wipes all edits and reloads the provided data. |

**As-of date selector.** Every screen and every copilot answer is computed for the end of the selected IST day. Edits default to that date as their effective date, so changes show up immediately in the current view.

### AI Growth Analyst (copilot)

- **Model and grounding.** Gemini (`gemini-3-flash-preview`, with `gemini-3.1-flash-lite` as fallback) uses function calling. It has **13 tools** that run the *same* `lib/metrics.js` code as the dashboard, so chat and dashboard numbers always agree.
  - `get_kpis`, `get_funnel`, `get_campaign_performance`, `list_opportunities`, `get_receivables`
  - `get_trend`, `compare_dates`, `get_brand_profile`, `list_tasks`
  - `query_records`: a generic read-only filter over any table, for unfamiliar questions
  - `get_data_dictionary`: what exists, what is simulated, what the data cannot answer
  - `calculate`: exact arithmetic
  - `propose_action`
- **Uses current data.** The database is re-read on every question, so edits made by reviewers are reflected straight away.
- **Labels provenance and admits uncertainty.**
  - Asked "how much reached our bank?", it says the provided data has no receipts and gives the simulated and user-recorded amounts separately.
  - It flags small samples and states its gaps.
- **Connects to execution.** `propose_action` only *drafts* a task, campaign change, stage change or payment. The chat shows a card with Confirm / Dismiss, and nothing is written until the user confirms.
- **Shows its work.** Each answer has a "How I got this" panel listing every data call and its arguments.
- **Handles follow-ups.** Conversation history is sent with each turn, and the model is told to re-query whenever dates or filters change.
- **Safety.** Text inside records is treated as data, not instructions. The model never sees API keys; all calls run in server functions.

**Example workflow (insight → action)**
1. "Are we on track for cash before the fest?" The copilot calls `get_kpis` and reports ₹14.2L collected vs a ₹17.5L goal, a ₹17.7L projection, and ₹5.8L overdue.
2. "Which campaign is dragging this down?" It calls `get_campaign_performance` and `get_receivables`: Warm Intros have the largest overdue amount, including Beardo ₹1L, and the three cold channels are at 0 wins from 33 opportunities.
3. "Create a high-priority task for the owner to chase the biggest overdue payment by 11 Apr." It drafts the task for Riya Kapoor, linked to O001. The user confirms, and the task appears on the Tasks board and in the change log.

### Architecture

```
Browser (React + Vite + Recharts)
   │  /api/dashboard  /api/mutate  /api/chat      (Vercel serverless functions, Node)
   ▼
lib/metrics.js  ← single source of analytics (dashboard + copilot)
lib/actions.js  ← all writes (versioned history, change_log)
lib/copilot.js  ← Gemini function-calling loop + tools
   │
Supabase Postgres (RLS on, no browser access; service-role key used only server-side)
```

---

## 6. Setup

1. **Supabase:** create a project. In **SQL Editor**, run `supabase/schema.sql`.
2. **Data:** put `Sponsor_Dataset.xlsx` in place and run `python3 supabase/build_seed.py Sponsor_Dataset.xlsx supabase/seed`. This creates the cleaned JSON plus labelled simulations.
3. **Load:** `npm install`, then `SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/seed.js`. This stores the restore snapshot in `seed_bundle` and loads every table.
4. **Run locally:**
   - `node scripts/dev-api.js` (API on :3001, needs `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`)
   - `npm run dev` (UI on :5173, proxies /api)
5. **Deploy:**
   - Import the GitHub repo in Vercel (framework: Vite).
   - Add the env vars `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` (optionally `GEMINI_MODEL`).
   - Deploy.

## 7. Tools used

- **App:** React 18, Vite 5, Recharts. Backend: Vercel serverless functions (Node 20+). Database: Supabase (free plan).
- **AI:** Google Gemini API (AI Studio free tier), REST function calling.
- **Data prep:** Python / pandas.
- **Built with help from Claude** (Anthropic) as a coding and analysis assistant. All analysis decisions, the Shaastra inputs and the strategy were reviewed by the author.
- Nothing was reused from templates. Recharts is used as a library.

## 8. Testing done

- **Metrics checked by hand against the raw sheets.** 24 confirmed (4 in-kind), ₹22.4L confirmed / ₹20.0L cash, 60 qualified (goal 55), 26 open deals worth ₹14.4L, 0 wins in the three cold channels, and correct target-version switching on 15 Mar.
- **As-of correctness.** On 1 Mar: 10 partnerships, launch-plan goals 40 / 20, no cash goal yet.
- **Copilot test set:**
  - on-track and gap
  - follow-up about which campaign is to blame
  - an unanswerable question (bank receipts, sponsor happiness)
  - task drafting with confirmation
  - what-if arithmetic
  - changed data (edit a stage, then re-ask)

## 9. Known limitations

- **Payments are simulated.** Real receipts must be recorded in Collections.
- **Budgets and spend are assumptions.**
- **Small sample.** 58 opportunities, so win rates in warm channels (89–100%) are almost certainly optimistic; the target model haircuts them.
- **Associations, not causes.** Activation links don't show uplift. Lost-deal reasons are limited to the qualification text.
- **No authentication.** It's a demo; anyone with the link can edit, and **Restore original data** resets everything.
- **Gemini free tier** can rate-limit or return 503 under load. The app retries and falls back to a lighter model.

---

## 10. Model appendix (detail behind the slides)

Tags: **D** = provided CampusFest 2025 dataset · **S** = Shaastra 2026 benchmark · **A** = assumption. Run `python3 model/target_model.py` to reproduce every number below.

### A1. Full funnel and how to reproduce each row

Each source row is: prospects × meeting rate × proposal rate (of meetings) × win rate (of proposals) × average deal × 0.89 cash share × share paid before the fest.

| Source | Prospects (base / stretch) | Meeting | Proposal | Win (base / stretch) | Avg deal (base / stretch) | Paid pre-fest (base / stretch) | Pre-fest ₹L (base / stretch) |
|---|---|---|---|---|---|---|---|
| Renewals | 24 / 24 | 100% | 95% | 50% / 65% | ₹93k / ₹1.07L | 80% / 90% | 7.55 / 12.70 |
| Warm intros | 12 / 25 | 90% | 85% | 70% / 80% | ₹98k / ₹1.05L | 85% / 92% | 4.76 / 13.15 |
| Creator referrals | 20 / 35 | 79% | 60% | 75% / 85% | ₹87k / ₹95k | 85% / 92% | 4.68 / 10.97 |
| Inbound page | 17 / 30 | 76% | 54% | 80% / 90% | ₹96k / ₹1.0L | 85% / 92% | 4.05 / 9.07 |
| Rival-fest list | 30 / 50 | 25% | 60% | 25% / 35% | ₹90k / ₹1.0L | 85% / 92% | 0.77 / 2.15 |
| **Total** | **103 / 164** | | | **31.6 / 57.9 deals** | | **83% / 91%** | **21.81 / 48.05** |

Worked example (warm intros, base): 12 × 0.90 × 0.85 × 0.70 × ₹98,000 × 0.89 × 0.85 = ₹4.76L.

Base totals: 103 prospects → 71.0 meetings → 52.9 proposals → 31.6 deals → ₹29.46L signed → ₹26.22L cash value → ₹21.81L before the fest. Stretch: 164 → 109.5 → 78.3 → 57.9 → ₹59.02L → ₹52.53L → ₹48.05L.

**Where the rates come from (D, at brand level, deduplicated):**
- Warm introductions: 8 brands, 9 opportunities, 8 won of 9 decided, average ₹98k.
- Creator referrals: 19 brands, 15 meetings (79%), 9 opportunities (60% of meetings), 9 of 9 won, average ₹87k.
- Inbound form: 17 brands, 13 meetings (76%), 7 opportunities (54%), 7 of 7 won, average ₹96k.
- Cold channels (email, LinkedIn, revival): 33 opportunities, 0 won. All 26 opportunities still open at the end of the 2025 campaign were from cold channels.
- Win rates are cut by 10–30 points because the samples are small and a 100% rate will not repeat.

### A2. Every assumption, with its source

| Input | Value | Tag | Basis |
|---|---|---|---|
| In-kind share | 11% (cash share 0.89) | D | ₹2.4L of ₹22.4L confirmed was in-kind |
| Renewal rate | 50% base / 65% stretch | S | Shaastra 2026 retention 48.5%; 65% assumes the ROI report and 2-year MoUs work |
| Renewal upgrade | +15% deal size in stretch | S | Shaastra's retention sheet plans ₹166L → ₹199.7L (+20%) from retention, upgrades and new leads |
| Paid before the fest, without payment terms | Renewals 65%, new deals 76% | S | ~₹1.3Cr of ~₹1.7Cr arrived before Shaastra 2026 (76%); admin-routed and long-standing sponsors paid late |
| Paid before the fest, with payment terms (bet 1) | 80–85% base / 90–92% stretch | A | Modelled effect of releasing deliverables as tranches land; to be tested (A4) |
| Delivery cost cutoff | Under 30% of the fee | A | Proposed cutoff so that a ₹1L deal leaves at least ₹70k for the fest. **To be set with the Finance team.** The CAT example (about ₹12L of cost on ₹15.4L, ~78%) shows the problem exists; it does not set the cutoff |
| Advance | 50% within 14 days of signing | S | Shaastra MoU practice; sponsors have accepted up to 75% |
| Rival-fest list rates | 25% meeting, 25% / 35% win | A | Untargeted cold won 0 of 23 (D); 20 of 106 Shaastra leads were high-probability (S) |
| Capacity | 4 owners × 3 meetings a week | D / A | 4 owners in the dataset; 3 meetings a week is an assumption |
| Budgets | ₹0 / ₹35k / ₹10k / ₹8k / ₹0 | A | Referral thank-yous, ROI report production, partner page |

### A3. Bet scores and CR-weeks

Score = (expected pre-fest cash − budget) ÷ CR-weeks. The win probability is already inside the cash figure. CR-weeks = meetings ÷ 3 a week + setup (A).

| Bet | Base pre-fest cash | Budget | Meetings | Setup | CR-weeks | Score (₹L per CR-week) |
|---|---|---|---|---|---|---|
| 1 Payment terms | +₹2.93L (uplift inside rows) | ₹0 | 0 | 2 | 2 | 1.5 |
| 2 Warm intros + creators | ₹9.44L | ₹35k | 26.6 | 1 | 9.9 | 0.9 |
| 3 Renewals | ₹7.55L | ₹10k | 24.0 | 2 | 10 | 0.7 |
| 4 New logos | ₹4.82L | ₹8k | 20.4 | 2 | 8.8 | 0.5 |
| 5 Runway | ₹0 in base; +₹16.3L in stretch | ₹0 | — | 4 | 4 | stretch only (4.1 on stretch) |

- Bet 5's +₹16.3L = stretch total (₹48.05L) − stretch rates applied to base volumes (₹31.71L).
- Bets 1 and 5 lift cash inside rows 2–4, so they are not added again.
- Ranking (score) is separate from execution order (cost of delay): renewals start first because sponsor budgets commit early.
- "17 of 18 won" for bet 2 = warm intros 8 of 9 + creator referrals 9 of 9 decided.

### A4. Payment-terms test design

- **Design:** alternate old and new terms across the first 12 proposals, matched by source.
- **Primary outcome:** cash collected within 14 days per proposal, compared with the old-terms group.
- **Guardrail:** proposal-to-sign conversion. A lower sign rate is acceptable only if cash per proposal still rises.
- **Read-out:** after 6 proposals (early look) and after 12 (decision).
- **Limit:** 12 proposals is a directional check, not statistical proof. Treat the result as a reason to keep or change the terms, not as a measured uplift.

### A5. Sensitivity and downside

| Case | Pre-fest cash |
|---|---|
| Base | ₹21.81L |
| Renewal rate 40% / 60% | ₹20.30L / ₹23.32L (±₹1.5L) |
| All warm win rates −10 points | ₹20.00L |
| No payment terms (bet 1 off) | ₹18.89L |
| Downside: renewals 40%, no payment terms, rival list at 0 | ₹16.97L (still above 2025's simulated ₹14.2L) |

The renewal rate is the biggest single lever.

### A6. Shaastra evidence: what it supports and what it does not

| Evidence (S) | Supports | Does not establish |
|---|---|---|
| Retention 48.5% | A 50% base renewal rate | That ROI reports will lift it to 65% |
| 7 of the top 20 leads cite late outreach | Starting earlier; modelling a longer runway | The size of the runway uplift (+₹16.3L is modelled) |
| 6 custom hackathons overloaded the events team | Limiting custom sponsor events | — |
| ₹10.7L in kind, ~₹1.4L of real savings | Not counting in-kind as revenue | — |
| Long-standing and admin-routed sponsors paid late | Payment-linked terms; renewal terms by payment history | The size of the payment-terms uplift (+₹2.9L is modelled) |
| Broad PSU outreach converted only BHEL (₹1L) | Deprioritising broad PSU outreach this campaign | That the PSU channel cannot pay; large anchored deals need established relationships |
| ~76% of sponsorship arrived before the fest | The base share paid before the fest | — |

### A7. Risks per bet and review rules

| Bet | Biggest risk | Review rule |
|---|---|---|
| 1 Payment terms | Sponsors refuse cash-linked terms | If 2 of the first 6 refuse, offer a 30% advance plus a bonus deliverable |
| 2 Warm intros | Intros are low quality | Under 30% won of 5 decided intro deals → review the loss reasons before changing the source group |
| 3 Renewals | Sponsors can't show ROI internally (Shaastra's stated reason for 48.5% retention) | Dues 7+ days late → renew with a 75% advance and hold deliverables; this does not block the renewal |
| 4 New logos | New categories don't buy (untargeted cold won 0 of 23) | 0 won of 5 decided → review the reasons, then close the list |
| 5 Runway | End-semester exams and team availability | Not staffed by 1 November → run the base plan only |

All win rates use decided deals (won + lost + withdrawn) as the denominator.

### A8. Sources

- **Provided data:** `Sponsor_Dataset.xlsx` (CampusFest 2025, synthetic).
- **Shaastra 2026 (author's CR team records):** sponsor and kind-deal list, retention sheet (₹166L → ₹199.7L plan), core applications for Spons & PR and CR.
- **Chennai:** Wikipedia, *Automotive industry in Chennai* (about 30% of India's automobile industry); Down To Earth, *India on e-wheels* (Tamil Nadu about 40% of India's EV production); Inc42, *Top 30 Funded SaaS Startups in Chennai* (Zoho, Freshworks, Chargebee, Zenoti, Postman).

### A9. Glossary and the reason behind every threshold

**Glossary**

| Term | Meaning |
|---|---|
| CR, CR-week | CR = Corporate Relations, Shaastra's name for the sponsorship team. A CR-week is one week of one sponsorship-team member's time: about 3 sponsor meetings with prep and follow-up, or a week of setup work (A). CampusFest has 4 owners, so 12 weeks = 48 CR-weeks. |
| Score | ₹L of expected pre-fest cash, minus budget, per CR-week spent. Used to rank the bets. |
| Decided deal | An opportunity that ended won, lost or withdrawn. Open deals are excluded. |
| Win % | Won ÷ decided deals. |
| Meet · prop | Meeting rate (prospects who meet) · proposal rate (meetings that get a proposal). |
| Cash 0.89 | 89% of signed value is cash; 11% was in kind in 2025 (D). |
| Paid 83% | Share of cash value paid before the fest in the base case. |
| Base / stretch | Base = the dataset's 12-week campaign window. Stretch = a 20-week runway starting in November, with the bets at full effect. |
| Week 0 | Prep before pitching starts (terms, MoU clause, slabs). |
| Split test | Alternate old and new payment terms across the first 12 proposals (6 each). |
| Senior team | The core team above the sponsor owners, used for escalations. |
| Rival-fest list | Sponsors of other Chennai fests, used as a targeted prospect list instead of cold outreach. |
| ROI report | A post-fest report to each partner: footfall, registrations, impressions, leads. |
| (D) / (S) / (A) | Provided dataset / Shaastra 2026 benchmark / assumption. |

**Why the model's assumptions are set where they are**

| Assumption | Value | Reason |
|---|---|---|
| Win-rate haircut | Data rates cut 10–30 points (to 70–80%) | Observed 100% on 9 of 9 (creators) and 7 of 7 (inbound). With so few deals, the 95% lower bound on the true rate is about 72% (9 of 9) and 65% (7 of 7) by the rule of three, so 70–80% is a defensible central value, not 100%. |
| Meetings per CR-week | 3 | Student owners with classes; each meeting needs prep and follow-up (A). Check: even at 2 a week, capacity is 96 meetings against the 71 the base needs. |
| Delivery cost | Under 30% of fee | A ₹1L deal should leave at least ₹70k for the fest. Proposed cutoff, to be set with the Finance team (A). |
| Budgets | ₹35k / ₹10k / ₹8k | ₹35k: thank-you gifts for 12–25 intros at ₹1.5–3k each. ₹10k: designing and printing ROI reports for 24 partners. ₹8k: partner-page design and hosting (A). |
| Payment-terms uplift | 72% → 83% paid pre-fest | Modelled effect of releasing deliverables as each tranche lands. Not observed anywhere; it is what the split test checks (A). |

**Why each slide 3 threshold is set where it is** (all A; they are starting points, adjusted as data comes in)

| Bet | Threshold | Reason |
|---|---|---|
| 1 Terms | Read after 6 proposals by week 4 | Half of the 12-proposal test, early enough to change terms before most deals are pitched. |
| 1 Terms | Scale if more cash per proposal and sign rate within 10 points | The goal is cash. A sign-rate drop under 10 points on 6 vs 6 proposals is within noise, provided cash per proposal is higher. |
| 1 Terms | Change if 2 of 6 refuse | One in three refusing means the terms are too strict; fall back to a 30% advance plus a bonus deliverable. |
| 2 Intros | Scale at ≥3 intros a week and ≥60% meeting | 3 a week is above the stretch pace (25 intros over the runway). 60% meeting still beats every source except renewals. |
| 2 Intros | Change at <1 intro a week | The base needs 12 intros in 12 weeks, so 1 a week is the floor. |
| 2 Intros | Review at <30% won of 5 decided | Under half the 70% the model assumes. Five deals is a small sample, so the loss reasons decide the action. |
| 3 Renewals | 18 of 24 met by week 3 | Three-quarters of past partners met in the first quarter of the campaign, before their budgets are committed elsewhere. |
| 3 Renewals | Scale at ≥60% by week 6; change at <50% | 50% is the base plan (Shaastra retained 48.5%, S). Above 60%, pitch tier upgrades; below 50%, the senior team calls the top 10. |
| 3 Renewals | Dues 7+ days late → 75% advance | 7 days is the app's escalation rule. Shaastra MoUs have accepted advances up to 75% (S). |
| 4 New logos | Scale at ≥2 qualified a week | 2025 inbound brought about 1.4 brands a week (17 in 12 weeks, D); 2 a week is above that pace. |
| 4 New logos | Change at <40% qualified | 2025 inbound met 76% of the time (D); under 40% means the page is attracting the wrong sponsors. |
| 4 New logos | Review at 0 won of 5 decided | Even at the assumed 25% win rate, 5 losses in a row happens about 24% of the time (0.75⁵), so it triggers a review, not an automatic stop. |
| 5 Runway | 10 proposals out by 15 Jan | An early mark for the stretch plan, which needs about 78 proposals in 20 weeks. |
| 5 Runway | Not staffed by 1 Nov → base plan | Without people in November there is no runway, so the stretch plan does not apply. |
