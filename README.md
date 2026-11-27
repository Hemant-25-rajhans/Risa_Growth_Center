# RISA Growth Center — Sponsorship Command Center

**Challenge B: Sponsorship Growth.** Goal: maximise sponsorship **cash collected before the fest**.
Built by Hemant Rajhans (IIT Madras) for the RISA Labs Growth APM assignment.

**Live product:** https://risa-growth-center-tan.vercel.app

The app is the team's operating console for sponsorship. It has five parts:
- **Measure:** funnel, KPIs vs targets, cash vs signed value.
- **Diagnose:** campaign signals, bottlenecks, collections aging.
- **Decide:** rule-based scale / change / stop, plus a cash projection.
- **Execute:** campaigns, deals, payments and tasks, all with saved edits.
- **AI Growth Analyst:** a Gemini copilot that answers only from the live data and drafts actions for you to confirm.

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
- Shaastra raised about ₹1.7Cr in sponsorship, but only about ₹1.3Cr was actually covered.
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

**Two targets, two time frames.** The dashboard's ₹17.5L cash goal is a replay goal for the provided CampusFest 2025 data, at its own 28-partnership target. The slide target (₹26.4L base / ₹53.6L stretch) is for the next edition, run with the bets below.

### Slide 1 — How high can we aim? (cash collected before the fest, Chennai)

**Why Chennai:** the author has spent 5 years inside Shaastra, IIT Madras: coordinator, head, core (Operations & Infrastructure), and now Co-Curricular Affairs Secretary. Funnel and payment behaviour therefore come from first-hand experience. Sponsors close by: auto, IT, BFSI, PSU and bank regional offices.

**Model** (`model/target_model.py`; base / stretch):

| Segment | Prospects | Meet · proposal · win (basis) | Avg deal | Paid pre-fest | Cash pre-fest ₹L |
|---|---|---|---|---|---|
| Renewals: last year's 24 partners | 24 / 24 | 65% / 75% renew (Shaastra) | ₹1.00L / ₹1.15L | 80% / 90% | 10.6 / 15.8 |
| Sponsor referrals + alumni | 15 / 25 | 80 · 75 · 70% (data won 89%, haircut) | ₹0.98L | 80% / 90% | 4.5 / 10.2 |
| Creator & community referrals | 25 / 40 | 79 · 60 · 75% (data won 100%, haircut) | ₹0.87L | 80% / 90% | 5.6 / 12.4 |
| Inbound partner form | 20 / 35 | 76 · 54 · 80% (data won 100%, haircut) | ₹0.96L | 80% / 90% | 4.3 / 9.9 |
| PSU / bank early track | 10 / 15 | 60 · 70 · 35% (Shaastra) | ₹2.5L / ₹3.0L | 40% / 60% | 1.5 / 5.1 |
| Cold email + LinkedIn (capped test) | 40 / 40 | 13 · 75 · 0% / 8% (data: 0 of 33 won) | ₹0.90L | 80% | 0.0 / 0.2 |
| **Total** | **134 / 179** | **39 / 62 deals; ₹39.5L / ₹70.3L signed** | in-kind 10–15% | **76% / 86%** | **26.4 / 53.6** |

- **Inputs from the author** (Shaastra): a 65% renewal rate; no faculty channel; low alumni help.
- **Capacity check:** 82 meetings (base) and 116 (stretch) against 144 available (4 owners × 3 a week × 12 weeks).
- **Baseline:** the current data, with simulated payments, collects ₹14.2L before the fest (71%).

### Slide 2 — Five ranked bets (ICE = impact × confidence ÷ effort, each scored 1–5)

| # | Bet | Cash pre-fest ₹L (base / stretch) | Budget · people · weeks | ICE |
|---|---|---|---|---|
| 1 | Payment-linked deliverables + MoU cash clause | +2.8 / +10.3 (raises the share paid pre-fest from 71% to 80–90%) | ₹0 · 1 · wk 1 | 12 |
| 2 | Renew first, clear dues first | 10.6 / 15.8 | ₹10k · 2 · wk 1–4 | 10 |
| 3 | Referral engine (partners, alumni, creators) | 10.0 / 22.6 | ₹35k · 3 · wk 2–10 | 7.5 |
| 4 | Inbound partner page | 4.3 / 9.9 | ₹8k · 1 · wk 1–12 | 4.5 |
| 5 | PSU / bank early track | 1.5 / 5.1 | ₹5k · 1 · PO by wk 8 | 1.3 |

**How the bets add up**
- **Double down on 1–3.** Bets 2 and 3 carry ₹20.6L of the ₹26.4L base.
- **Bet 1 is a multiplier, not a segment.** It turns signed deals into cash before the fest. Without it, the same deals give ₹23.6L.

**What we reject**
- **Cold outreach at scale.** The data shows 0 wins from 33 cold opportunities.
- **Custom events for title sponsors.** In one year Shaastra ran 7 of these and overloaded its events team.

**Scoring scales (all assumptions)**
- **Impact:** ₹10L+ = 5, ₹5–10L = 4, ₹2.5–5L = 3, under ₹2.5L = 2.
- **Confidence:** 4 when the data and Shaastra experience agree, 3 with one source, 2 for experience only.
- **Budgets** are assumptions too.

### Slide 3 — How we'll know

Each bet has its biggest risk, an early signal (weeks 2–4), and scale / change / stop lines.

| Bet | Scale when | Change when | Stop when |
|---|---|---|---|
| 1 · Cash clause | ≥70% of advances paid on time | 2 of the first 6 sponsors refuse it: offer 50% advance + a bonus deliverable instead | Win rate drops by more than 20 points |
| 2 · Renewals | ≥60% renewed by week 6 | Under 50%: core team calls the top 10 | — (any tranche >7 days overdue is escalated) |
| 3 · Referrals | ≥3 intros a week and ≥60% of them meet | Fewer than 1 intro a week | Win rate below 30% after 5 deals |
| 4 · Inbound | ≥2 qualified forms a week | Under 40% qualified: stricter form | 0 qualified in 3 weeks |
| 5 · PSU / bank | — | No PO by week 8: move to next year's forecast | No meeting by week 4 |
| Cold test | — | — | 5+ deals and 0 wins (already true in the data) |

The campaign thresholds live in `lib/config.js`, so the slides and the dashboard use the same numbers.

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
