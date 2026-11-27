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
  minOppsToJudge: 5,          // below this, evidence is insufficient -> "watch"
  stopWinRate: 0.0,           // >= minOppsToJudge opportunities and 0 confirmed -> "stop or change"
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
