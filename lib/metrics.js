// Deterministic analytics for the sponsorship funnel. Pure functions over raw table rows.
// Used by BOTH the dashboard API and the AI copilot tools, so they can never disagree.
import {
  FEST_START, OPEN_STAGES, STAGE_WIN_PROB, P_COLLECT_BEFORE_FEST, ADVANCE_SHARE, THRESHOLDS, HISTORY_END,
} from './config.js';

const DAY = 86400000;
export const t = (v) => (v ? new Date(v).getTime() : NaN);
// "Each selected date means the end of that day in Asia/Kolkata."
export const cutoffOf = (asOf) => new Date(`${asOf}T23:59:59.999+05:30`).getTime();
const festT = t(FEST_START);
const round = (x, d = 1) => (Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : null);
const pct = (a, b) => (b > 0 ? round((100 * a) / b, 1) : null);
const sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + (Number(f(x)) || 0), 0);
const uniq = (arr) => [...new Set(arr)];
const istDate = (ms) => new Date(ms + 5.5 * 3600000).toISOString().slice(0, 10);

// Latest full-state version per key with effective time <= cutoff (never sum history states).
export function latestBy(rows, key, tsField, cutoff) {
  const m = new Map();
  for (const r of rows) {
    const rt = t(r[tsField]);
    if (!(rt <= cutoff)) continue;
    const prev = m.get(r[key]);
    if (!prev || rt > t(prev[tsField]) || (rt === t(prev[tsField]) && String(r.history_id) > String(prev.history_id))) m.set(r[key], r);
  }
  return m;
}

const RESPONSE_EVENTS = new Set(['replied', 'web_inbound', 'meeting_booked', 'meeting_held', 'introduction_received']);
const CONTACT_EVENTS = new Set(['outreach_sent', 'introduction_received', 'web_inbound']);

// Build a full snapshot "as of" end of the given IST date.
export function snapshot(db, asOf) {
  const cutoff = cutoffOf(asOf);
  const campaigns = db.sponsor_campaigns;
  const campName = Object.fromEntries(campaigns.map((c) => [c.sponsor_campaign_id, c.campaign_name]));
  const brandName = Object.fromEntries(db.brands.map((b) => [b.brand_id, b.brand_name]));

  const brands = db.brands.filter((b) => t(b.created_at) <= cutoff);
  const inter = db.interactions.filter((i) => t(i.occurred_at) <= cutoff);
  const qualLatest = latestBy(db.brand_qualification, 'brand_id', 'effective_at', cutoff);
  const opps = db.opportunities.filter((o) => t(o.created_at) <= cutoff);
  const ohLatest = latestBy(db.opportunity_history, 'opportunity_id', 'effective_at', cutoff);

  // first time each opp reached partner_confirmed (<= cutoff)
  const firstConf = new Map();
  for (const h of db.opportunity_history) {
    if (h.stage !== 'partner_confirmed' || !(t(h.effective_at) <= cutoff)) continue;
    const p = firstConf.get(h.opportunity_id);
    if (!p || t(h.effective_at) < p) firstConf.set(h.opportunity_id, t(h.effective_at));
  }

  const receipts = db.payments_received.filter((p) => t(p.received_at) <= cutoff);
  const recvByOpp = new Map();
  for (const p of receipts) recvByOpp.set(p.opportunity_id, [...(recvByOpp.get(p.opportunity_id) || []), p]);

  // ---------- opportunity rows ----------
  const oppRows = opps.map((o) => {
    const h = ohLatest.get(o.opportunity_id);
    const stage = h ? h.stage : 'prospecting';
    const rec = (recvByOpp.get(o.opportunity_id) || []).sort((a, b) => t(a.received_at) - t(b.received_at));
    const stageSince = (() => {
      // earliest consecutive version with this stage up to cutoff
      const hist = db.opportunity_history.filter((x) => x.opportunity_id === o.opportunity_id && t(x.effective_at) <= cutoff).sort((a, b) => t(a.effective_at) - t(b.effective_at));
      let since = null;
      for (const x of hist) { if (x.stage === stage) { if (since === null) since = t(x.effective_at); } else since = null; }
      return since;
    })();
    return {
      opportunity_id: o.opportunity_id,
      opportunity_name: o.opportunity_name,
      brand_id: o.brand_id,
      brand_name: brandName[o.brand_id] || o.brand_id,
      campaign_id: o.sponsor_campaign_id,
      campaign_name: campName[o.sponsor_campaign_id] || o.sponsor_campaign_id,
      support_type: o.support_type,
      stage,
      owner_name: h?.owner_name || null,
      proposed_value_inr: Number(h?.proposed_value_inr || 0),
      confirmed_value_inr: stage === 'partner_confirmed' ? Number(h?.confirmed_value_inr || 0) : 0,
      created_at: o.created_at,
      last_update_at: h?.effective_at || o.created_at,
      days_in_stage: stageSince ? Math.floor((cutoff - stageSince) / DAY) : null,
      confirmed_at: firstConf.has(o.opportunity_id) && stage === 'partner_confirmed' ? new Date(firstConf.get(o.opportunity_id)).toISOString() : null,
      cash_received_inr: sum(rec, (p) => p.amount_inr),
      cash_received_before_fest_inr: sum(rec.filter((p) => t(p.received_at) < festT), (p) => p.amount_inr),
      has_simulated_payments: rec.some((p) => p.is_simulated),
      user_edited: !!(h && h.source === 'user'),
    };
  });
  const confirmed = oppRows.filter((o) => o.stage === 'partner_confirmed');
  const confirmedCash = confirmed.filter((o) => o.support_type === 'cash');

  // ---------- receivables (allocate receipts to tranches in due order) ----------
  const schedByOpp = new Map();
  for (const s of db.payment_schedule) schedByOpp.set(s.opportunity_id, [...(schedByOpp.get(s.opportunity_id) || []), s]);
  const tranches = [];
  for (const o of confirmedCash) {
    const sched = (schedByOpp.get(o.opportunity_id) || []).sort((a, b) => t(a.due_at) - t(b.due_at));
    let pool = o.cash_received_inr;
    for (const s of sched) {
      const due = Number(s.amount_due_inr);
      const paid = Math.min(pool, due); pool -= paid;
      const unpaid = due - paid;
      const dueT = t(s.due_at);
      const overdueDays = unpaid > 0 && dueT < cutoff ? Math.floor((cutoff - dueT) / DAY) : 0;
      tranches.push({
        opportunity_id: o.opportunity_id, brand_name: o.brand_name, campaign_name: o.campaign_name, owner_name: o.owner_name,
        tranche: s.tranche, amount_due_inr: due, paid_inr: paid, unpaid_inr: unpaid, due_at: s.due_at,
        status: unpaid === 0 ? 'paid' : dueT < cutoff ? 'overdue' : 'upcoming', days_overdue: overdueDays,
        is_simulated: s.is_simulated,
      });
    }
    if (!sched.length) tranches.push({ opportunity_id: o.opportunity_id, brand_name: o.brand_name, campaign_name: o.campaign_name, owner_name: o.owner_name, tranche: 'no_terms', amount_due_inr: o.confirmed_value_inr, paid_inr: Math.min(o.cash_received_inr, o.confirmed_value_inr), unpaid_inr: Math.max(0, o.confirmed_value_inr - o.cash_received_inr), due_at: null, status: 'no_terms', days_overdue: 0, is_simulated: false });
  }
  const unpaid = tranches.filter((x) => x.unpaid_inr > 0);
  const aging = { 'not due yet': 0, '1-7 days': 0, '8-30 days': 0, '30+ days': 0, 'no terms set': 0 };
  for (const x of unpaid) {
    const k = x.status === 'no_terms' ? 'no terms set' : x.status === 'upcoming' ? 'not due yet' : x.days_overdue <= 7 ? '1-7 days' : x.days_overdue <= 30 ? '8-30 days' : '30+ days';
    aging[k] += x.unpaid_inr;
  }

  // ---------- brand funnel (distinct brands) ----------
  const brandSet = (pred) => uniq(inter.filter(pred).map((i) => i.brand_id));
  const contacted = brandSet((i) => CONTACT_EVENTS.has(i.event_type));
  const responded = brandSet((i) => RESPONSE_EVENTS.has(i.event_type) && i.event_type !== 'introduction_received');
  const positive = brandSet((i) => (i.event_type === 'replied' && i.outcome === 'positive') || i.event_type === 'web_inbound' || i.event_type === 'meeting_booked' || i.event_type === 'meeting_held');
  const met = brandSet((i) => i.event_type === 'meeting_held');
  const qualified = [...qualLatest.values()].filter((q) => q.qualification_status === 'qualified').map((q) => q.brand_id);
  const oppBrands = uniq(opps.map((o) => o.brand_id));
  const proposalBrands = uniq(oppRows.filter((o) => ['proposal_sent', 'negotiating', 'partner_confirmed'].includes(o.stage) || o.confirmed_at).map((o) => o.brand_id));
  const confirmedBrands = uniq(confirmed.map((o) => o.brand_id));
  const paidBrands = uniq(confirmedCash.filter((o) => o.cash_received_inr > 0).map((o) => o.brand_id));
  const funnel = [
    { step: 'Brands in research list', brands: brands.length },
    { step: 'Contacted', brands: contacted.length },
    { step: 'Responded (any reply / inbound / meeting)', brands: responded.length },
    { step: 'Positive signal', brands: positive.length },
    { step: 'Meeting held', brands: met.length },
    { step: 'Qualified (latest status)', brands: qualified.length },
    { step: 'Opportunity created', brands: oppBrands.length },
    { step: 'Proposal sent or later', brands: proposalBrands.length },
    { step: 'Partner confirmed', brands: confirmedBrands.length },
    { step: 'Cash received (simulated payments)', brands: paidBrands.length },
  ].map((s, i, arr) => ({ ...s, conv_from_prev_pct: i ? pct(s.brands, arr[i - 1].brands) : null }));

  const qualCounts = {};
  for (const q of qualLatest.values()) qualCounts[q.qualification_status] = (qualCounts[q.qualification_status] || 0) + 1;
  const stageCounts = {};
  for (const o of oppRows) {
    stageCounts[o.stage] = stageCounts[o.stage] || { count: 0, proposed_value_inr: 0, confirmed_value_inr: 0 };
    stageCounts[o.stage].count++; stageCounts[o.stage].proposed_value_inr += o.proposed_value_inr; stageCounts[o.stage].confirmed_value_inr += o.confirmed_value_inr;
  }

  // ---------- targets ----------
  const tgt = [...db.targets].filter((x) => t(x.effective_at) <= cutoff).sort((a, b) => t(a.effective_at) - t(b.effective_at));
  const srcT = tgt.filter((x) => x.source === 'source_data').pop() || null;
  const cashT = tgt.filter((x) => x.cash_collected_goal_inr).pop() || null;

  // ---------- money ----------
  const cashValue = sum(confirmedCash, (o) => o.confirmed_value_inr);
  const received = sum(receipts.filter((p) => confirmedCash.some((o) => o.opportunity_id === p.opportunity_id)), (p) => p.amount_inr);
  const receivedPreFest = sum(receipts.filter((p) => t(p.received_at) < festT && confirmedCash.some((o) => o.opportunity_id === p.opportunity_id)), (p) => p.amount_inr);
  const outstanding = sum(unpaid, (x) => x.unpaid_inr);
  const overdue = sum(unpaid.filter((x) => x.status === 'overdue'), (x) => x.unpaid_inr);

  // Win probability for an open deal: the campaign's own record once it has >= 3 decided deals
  // (evidence), otherwise the assumed stage probability.
  const campWin = {};
  for (const c of campaigns) {
    const co = oppRows.filter((o) => o.campaign_id === c.sponsor_campaign_id);
    const w = co.filter((o) => o.stage === 'partner_confirmed').length;
    const d = w + co.filter((o) => ['lost', 'withdrawn'].includes(o.stage)).length;
    campWin[c.sponsor_campaign_id] = d >= 3 ? { p: w / d, basis: `campaign record ${w}/${d}` } : null;
  }
  const winP = (o) => (campWin[o.campaign_id] ? campWin[o.campaign_id].p : STAGE_WIN_PROB[o.stage] || 0);
  for (const o of oppRows) if (OPEN_STAGES.includes(o.stage)) { o.win_probability = round(winP(o), 2); o.win_probability_basis = campWin[o.campaign_id]?.basis || `assumed stage probability (${o.stage})`; }

  // projection of cash collected before the fest (only meaningful while asOf < fest)
  const openOpps = oppRows.filter((o) => OPEN_STAGES.includes(o.stage));
  let projection = null;
  if (cutoff < festT) {
    const dueBeforeFest = sum(unpaid.filter((x) => x.due_at && t(x.due_at) < festT), (x) => x.unpaid_inr);
    // A new deal needs ~2 weeks to sign and pay an advance (assumption), so pipeline only counts if the fest is > 14 days away.
    const daysLeft = (festT - cutoff) / DAY;
    const pipelineAdv = daysLeft > 14 ? sum(openOpps.filter((o) => o.support_type === 'cash'), (o) => o.proposed_value_inr * winP(o) * ADVANCE_SHARE) : 0;
    projection = {
      collected_so_far_inr: receivedPreFest,
      expected_from_unpaid_tranches_inr: Math.round(dueBeforeFest * P_COLLECT_BEFORE_FEST),
      expected_from_open_pipeline_advances_inr: Math.round(pipelineAdv),
      projected_cash_before_fest_inr: Math.round(receivedPreFest + dueBeforeFest * P_COLLECT_BEFORE_FEST + pipelineAdv),
      assumptions: `P(collect unpaid tranche before fest)=${P_COLLECT_BEFORE_FEST} (assumption); win probability = campaign's own confirmed/(confirmed+lost+withdrawn) when it has >=3 decided deals, else assumed stage probability ${JSON.stringify(STAGE_WIN_PROB)}; advance share before fest ${ADVANCE_SHARE} (assumption); open pipeline counted only when the fest is more than 14 days away (assumption: ~2 weeks from negotiation to advance payment).`,
    };
  }

  // ---------- campaign performance ----------
  const campaignRows = campaigns.map((c) => {
    const id = c.sponsor_campaign_id;
    const ci = inter.filter((i) => i.sponsor_campaign_id === id);
    const co = oppRows.filter((o) => o.campaign_id === id);
    const won = co.filter((o) => o.stage === 'partner_confirmed');
    const lost = co.filter((o) => ['lost', 'withdrawn'].includes(o.stage));
    const open = co.filter((o) => OPEN_STAGES.includes(o.stage));
    const cashWon = won.filter((o) => o.support_type === 'cash');
    const cv = sum(cashWon, (o) => o.confirmed_value_inr);
    const cr = sum(cashWon, (o) => o.cash_received_inr);
    const qualifiedHere = [...qualLatest.values()].filter((q) => q.sponsor_campaign_id === id && q.qualification_status === 'qualified').length;
    const brandsTouched = uniq(ci.map((i) => i.brand_id)).length;
    const attempts = uniq(ci.map((i) => i.attempt_id)).length;
    const respondedB = uniq(ci.filter((i) => i.event_type === 'replied' || i.event_type === 'web_inbound' || i.event_type === 'meeting_booked').map((i) => i.brand_id)).length;
    const meetings = uniq(ci.filter((i) => i.event_type === 'meeting_held').map((i) => i.brand_id)).length;
    const decided = won.length + lost.length;
    const winRate = decided ? won.length / decided : null;
    const collectionRate = cv ? cr / cv : null;
    const spent = Number(c.spent_inr || 0);
    const costPerDeal = won.length ? spent / won.length : null;
    // stage conversions to locate the bottleneck
    const stages = [
      ['brands touched -> responded', brandsTouched, respondedB],
      ['responded -> meeting held', respondedB, meetings],
      ['opportunities -> confirmed', co.length, won.length],
    ];
    let bottleneck = null;
    for (const [name, a, b] of stages) { if (a >= 3) { const r = b / a; if (!bottleneck || r < bottleneck.rate) bottleneck = { stage: name, rate: round(r, 2), from: a, to: b }; } }
    // rule-based signal (thresholds documented on Slide 3)
    let signal = 'watch'; const reasons = [];
    if (co.length >= THRESHOLDS.minOppsToJudge && won.length === 0) { signal = 'stop_or_change'; reasons.push(`${co.length} opportunities, 0 confirmed`); }
    else if (co.length < THRESHOLDS.minOppsToJudge) { reasons.push(`only ${co.length} opportunities: not enough evidence`); }
    if (signal === 'watch' && decided >= THRESHOLDS.minDecidedToJudge && winRate < THRESHOLDS.stopWinRate) { signal = 'stop_or_change'; reasons.push(`win rate ${round(winRate * 100)}% on ${decided} decided deals < ${THRESHOLDS.stopWinRate * 100}%`); }
    if (winRate !== null && winRate >= THRESHOLDS.scaleWinRate && won.length >= 3) { signal = 'scale'; reasons.push(`win rate ${round(winRate * 100)}% on ${decided} decided deals`); }
    if (collectionRate !== null && collectionRate < THRESHOLDS.minCollectionRate) { reasons.push(`collection rate ${round(collectionRate * 100)}% < ${THRESHOLDS.minCollectionRate * 100}%`); if (signal === 'scale') signal = 'scale_but_fix_collections'; else if (signal === 'watch') signal = 'fix_collections'; }
    if (costPerDeal !== null && costPerDeal > THRESHOLDS.maxCostPerDealInr) reasons.push(`spend per deal INR ${Math.round(costPerDeal)} > ${THRESHOLDS.maxCostPerDealInr}`);
    return {
      campaign_id: id, campaign_name: c.campaign_name, channel: c.channel, owner_name: c.owner_name, status: c.status,
      brands_touched: brandsTouched, outreach_attempts: attempts, brands_responded: respondedB, meetings_held: meetings,
      qualified_brands: qualifiedHere, opportunities: co.length, open_opportunities: open.length, confirmed: won.length, lost_or_withdrawn: lost.length,
      win_rate_pct: winRate === null ? null : round(winRate * 100), response_rate_pct: pct(respondedB, brandsTouched),
      open_pipeline_inr: sum(open, (o) => o.proposed_value_inr), weighted_pipeline_inr: Math.round(sum(open, (o) => o.proposed_value_inr * winP(o))),
      confirmed_value_inr: sum(won, (o) => o.confirmed_value_inr), confirmed_cash_value_inr: cv, cash_received_inr: cr,
      collection_rate_pct: collectionRate === null ? null : round(collectionRate * 100),
      budget_inr: Number(c.budget_inr || 0), spent_inr: spent, budget_source: c.budget_source,
      cost_per_confirmed_deal_inr: costPerDeal === null ? null : Math.round(costPerDeal),
      cash_per_rupee_spent: spent ? round(cr / spent, 1) : null,
      bottleneck, signal, signal_reasons: reasons,
    };
  });

  // ---------- weekly trend ----------
  const weekOf = (ms) => { const d = new Date(istDate(ms)); const wd = (d.getUTCDay() + 6) % 7; return new Date(d.getTime() - wd * DAY).toISOString().slice(0, 10); };
  const weeks = new Map();
  const bump = (ms, k, v = 1) => { if (!(ms <= cutoff)) return; const w = weekOf(ms); const o = weeks.get(w) || { week: w, outreach_attempts: 0, positive_replies: 0, opportunities_created: 0, confirmations: 0, confirmed_value_inr: 0, cash_received_inr: 0 }; o[k] += v; weeks.set(w, o); };
  const seenAttempt = new Set();
  for (const i of inter) { if (i.event_type === 'outreach_sent' && !seenAttempt.has(i.attempt_id)) { seenAttempt.add(i.attempt_id); bump(t(i.occurred_at), 'outreach_attempts'); } if (i.event_type === 'replied' && i.outcome === 'positive') bump(t(i.occurred_at), 'positive_replies'); }
  for (const o of opps) bump(t(o.created_at), 'opportunities_created');
  for (const o of confirmed) if (o.confirmed_at) { bump(t(o.confirmed_at), 'confirmations'); bump(t(o.confirmed_at), 'confirmed_value_inr', o.confirmed_value_inr); }
  for (const p of receipts) bump(t(p.received_at), 'cash_received_inr', Number(p.amount_inr));
  let cumC = 0, cumV = 0, cumCash = 0;
  const trend = [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week)).map((w) => ({ ...w, cum_confirmations: (cumC += w.confirmations), cum_confirmed_value_inr: (cumV += w.confirmed_value_inr), cum_cash_inr: (cumCash += w.cash_received_inr) }));

  const kpis = {
    as_of: asOf,
    brands_in_research: brands.length,
    brands_contacted: contacted.length,
    qualified_brands: qualified.length,
    qualified_brands_goal: srcT?.qualified_brands_goal ?? null,
    confirmed_partnerships: confirmed.length,
    confirmed_partnerships_goal: srcT?.confirmed_partnerships_goal ?? null,
    confirmed_brands: confirmedBrands.length,
    confirmed_value_inr: sum(confirmed, (o) => o.confirmed_value_inr),
    confirmed_cash_value_inr: cashValue,
    confirmed_in_kind_value_inr: sum(confirmed.filter((o) => o.support_type !== 'cash'), (o) => o.confirmed_value_inr),
    in_kind_deals: confirmed.filter((o) => o.support_type !== 'cash').length,
    cash_received_inr: received,
    cash_received_before_fest_inr: receivedPreFest,
    cash_received_simulated_inr: sum(receipts.filter((p) => p.is_simulated && confirmedCash.some((o) => o.opportunity_id === p.opportunity_id)), (p) => p.amount_inr),
    cash_received_user_recorded_inr: sum(receipts.filter((p) => !p.is_simulated && confirmedCash.some((o) => o.opportunity_id === p.opportunity_id)), (p) => p.amount_inr),
    cash_goal_inr: cashT?.cash_collected_goal_inr ?? null,
    signed_value_goal_inr: cashT?.signed_value_goal_inr ?? null,
    collection_rate_pct: pct(received, cashValue),
    outstanding_inr: outstanding,
    overdue_inr: overdue,
    open_opportunities: openOpps.length,
    open_pipeline_inr: sum(openOpps, (o) => o.proposed_value_inr),
    weighted_pipeline_inr: Math.round(sum(openOpps, (o) => o.proposed_value_inr * winP(o))),
    lost_or_withdrawn: oppRows.filter((o) => ['lost', 'withdrawn'].includes(o.stage)).length,
    target_version: srcT?.target_version || null,
    cash_target_version: cashT?.target_version || null,
    days_to_fest: Math.ceil((festT - cutoff) / DAY),
  };

  return {
    as_of: asOf, kpis, funnel, qualification_status_counts: qualCounts, stage_counts: stageCounts,
    campaigns: campaignRows, opportunities: oppRows, tranches, receivables_aging_inr: aging, projection, trend,
    targets: { source_version: srcT, cash_version: cashT },
  };
}

export function dataCoverage(db) {
  return {
    history_window: `2025-01-15 to ${HISTORY_END} (IST); fest 12-13 Apr 2025`,
    row_counts: Object.fromEntries(Object.entries(db).map(([k, v]) => [k, Array.isArray(v) ? v.length : 0])),
    simulated_payments: db.payments_received.filter((p) => p.is_simulated).length,
    user_recorded_payments: db.payments_received.filter((p) => !p.is_simulated).length,
    user_edited_opportunity_versions: db.opportunity_history.filter((h) => h.source === 'user').length,
  };
}
