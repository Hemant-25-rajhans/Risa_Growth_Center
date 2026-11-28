// Shared constants. Every number here that is not in the source data is an ASSUMPTION and is labelled.

export const FEST_START = '2025-04-12T10:00:00+05:30';
export const FEST_END = '2025-04-13T20:00:00+05:30';
export const HISTORY_START = '2025-01-15';
export const HISTORY_END = '2025-04-20';
export const DEFAULT_AS_OF = '2025-04-10';

// Stage order for opportunities (source: field guide)
export const OPEN_STAGES = ['prospecting', 'contacted', 'proposal_sent', 'negotiating'];
export const CLOSED_STAGES = ['partner_confirmed', 'lost', 'withdrawn'];
export const ALL_STAGES = [...OPEN_STAGES, ...CLOSED_STAGES];

// ASSUMPTION: probability that an open opportunity at this stage ends confirmed.
// Small sample (58 opps) so these are judgement calls, not fitted values.
export const STAGE_WIN_PROB = { prospecting: 0.10, contacted: 0.15, proposal_sent: 0.35, negotiating: 0.55 };

// ASSUMPTION: share of an unpaid, already-due-before-fest tranche that still arrives before the fest.
export const P_COLLECT_BEFORE_FEST = 0.6;
// ASSUMPTION (Shaastra MoU practice): advance share of deal value paid before the fest for a new deal.
export const ADVANCE_SHARE = 0.5;

// Decision thresholds (mirrors Slide 3). Applied per campaign, as of the selected date.
export const THRESHOLDS = {
  minOppsToJudge: 5,          // below this, evidence is insufficient -> "watch"; 5+ opportunities and 0 confirmed -> "stop or change"
  minDecidedToJudge: 5,       // win-rate rules use DECIDED deals (confirmed + lost + withdrawn) as the denominator
  stopWinRate: 0.30,          // >= minDecidedToJudge decided deals and win rate below this -> "stop or change" (Slide 3)
  scaleWinRate: 0.5,          // confirmed / (confirmed + lost + withdrawn) at or above -> "scale"
  minCollectionRate: 0.6,     // cash received / confirmed cash value below this -> "fix collections"
  maxCostPerDealInr: 15000,   // spend per confirmed deal above this -> "review spend"
  overdueDaysEscalate: 7,     // tranche overdue by more than this -> escalate
};

export const SOURCE_NOTES = {
  source_data: 'Provided Sponsor Dataset (synthetic CampusFest 2025)',
  simulated: 'Simulated by us from stated assumptions; not in the provided data',
  assumption: 'Assumption by us; see README',
  user: 'Changed by a user in this app',
};

// Next-edition plan (Slide 1-2, model/target_model.py). Base = 12-week window as in 2025; stretch = 5-month runway.
// Tags: D = provided dataset, S = Shaastra 2026 benchmark, A = assumption.
export const NEXT_EDITION_PLAN = {
  target_cash_before_fest_inr: { base: 2181000, stretch: 4805000 },
  baseline_2025_simulated_prefest_inr: 1420000,
  funnel_base: { prospects: 103, meetings: 71, proposals: 53, deals: 32, signed_inr: 2946000, cash_value_inr: 2622000, prefest_inr: 2181000, prefest_share: 0.83 },
  funnel_stretch: { prospects: 164, meetings: 110, proposals: 78, deals: 58, signed_inr: 5902000, cash_value_inr: 5253000, prefest_inr: 4805000, prefest_share: 0.91 },
  sources_base_stretch_prefest_inr: {
    renewals_24_partners: [755000, 1270000],      // win 50% (S: Shaastra retention 48.5%) / 65%
    warm_intros_alumni_placement: [476000, 1315000], // D: 8 of 9 decided won; haircut to 70/80%
    creator_referrals: [468000, 1097000],          // D: 9 of 9 decided won; haircut to 75/85%
    inbound_page: [405000, 907000],                 // D: 7 of 7 decided won; haircut to 80/90%
    rival_fest_list: [77000, 215000],               // A: targeted list, 25/35% win (untargeted cold won 0 of 23)
  },
  bets_ranked: [
    { rank: 1, bet: 'Payment-linked deliverables + fewer slabs', base_inr: 293000, stretch_inr: 968000, note: 'uplift inside the source rows, not additive', cr_weeks: 2, budget_inr: 0, score_lakh_per_cr_week: 1.5 },
    { rank: 2, bet: 'Warm-intro engine (partners, alumni, placement cell, creators)', base_inr: 944000, stretch_inr: 2412000, cr_weeks: 9.9, budget_inr: 35000, score_lakh_per_cr_week: 0.9 },
    { rank: 3, bet: 'Renewals with ROI report + 2-year MoU', base_inr: 755000, stretch_inr: 1270000, cr_weeks: 10, budget_inr: 10000, score_lakh_per_cr_week: 0.7 },
    { rank: 4, bet: 'New logos: public tier page + rival-fest sponsor list', base_inr: 482000, stretch_inr: 1122000, cr_weeks: 8.8, budget_inr: 8000, score_lakh_per_cr_week: 0.5 },
    { rank: 5, bet: 'Start 5 months out instead of 12 weeks', base_inr: 0, stretch_inr: 1630000, note: 'stretch enabler, inside the source rows', cr_weeks: 4, budget_inr: 0 },
  ],
  rejected: ['mass cold email/LinkedIn (0 of 23 won in data)', 'PSU/bank broad track (Shaastra: only BHEL, 1L)', 'custom events per sponsor (Shaastra: 6 custom hackathons overloaded events team)', 'in-kind counted as revenue'],
  framework: 'score = (expected pre-fest cash - budget) / CR-weeks; gate: net-positive after delivery cost; execution order by cost of delay',
};

// The copilot reads THRESHOLDS (data dictionary + campaign tool), so the plan is attached here, clearly named.
THRESHOLDS.next_edition_plan_ASSUMPTION = {
  note: 'Strategy model from the slides for the NEXT edition (not a measurement of the 2025 data). Say which one you are using.',
  ...NEXT_EDITION_PLAN,
};
