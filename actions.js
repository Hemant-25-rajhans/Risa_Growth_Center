// All write operations. Every change is persisted and logged in change_log.
// The AI copilot can only PROPOSE these; the user confirms in the UI, which then calls /api/mutate.
import { sb, loadAll, insertRows, TABLES } from './db.js';
import { ALL_STAGES } from './config.js';

const now = () => new Date().toISOString();
const id = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
const istEndOf = (d) => `${d}T18:00:00+05:30`;

async function log(entity, entity_id, action, detail, actor = 'user') {
  await sb().from('change_log').insert({ entity, entity_id, action, detail, actor });
}
function must(cond, msg) { if (!cond) throw Object.assign(new Error(msg), { status: 400 }); }

export const ACTIONS = {
  // Change an opportunity's stage and/or value. Appends a new full-state history version (never overwrites).
  async update_opportunity(p) {
    must(p.opportunity_id, 'opportunity_id required');
    const { data: hist } = await sb().from('opportunity_history').select('*').eq('opportunity_id', p.opportunity_id).order('effective_at', { ascending: false }).limit(1);
    must(hist && hist.length, `Unknown opportunity ${p.opportunity_id}`);
    const last = hist[0];
    const stage = p.stage || last.stage;
    must(ALL_STAGES.includes(stage), `Invalid stage ${stage}`);
    const proposed = p.proposed_value_inr != null ? Number(p.proposed_value_inr) : Number(last.proposed_value_inr);
    let confirmedVal = p.confirmed_value_inr != null ? Number(p.confirmed_value_inr) : Number(last.confirmed_value_inr);
    if (stage !== 'partner_confirmed') confirmedVal = 0;
    else if (!confirmedVal) confirmedVal = proposed;
    const effective_at = p.effective_date ? istEndOf(p.effective_date) : now();
    const row = { history_id: id('UH'), opportunity_id: p.opportunity_id, brand_id: last.brand_id, stage, proposed_value_inr: proposed, confirmed_value_inr: confirmedVal, owner_id: last.owner_id, owner_name: p.owner_name || last.owner_name, effective_at, source: 'user' };
    await insertRows('opportunity_history', [row]);
    // New cash confirmation -> create standard payment terms if none exist (50% in 14 days, balance before fest).
    if (stage === 'partner_confirmed') {
      const { data: opp } = await sb().from('opportunities').select('support_type').eq('opportunity_id', p.opportunity_id).single();
      const { data: sched } = await sb().from('payment_schedule').select('schedule_id').eq('opportunity_id', p.opportunity_id);
      if (opp?.support_type === 'cash' && !(sched || []).length) {
        const base = new Date(effective_at);
        const adv = Math.floor(confirmedVal / 2);
        const advDue = new Date(Math.min(base.getTime() + 14 * 86400000, new Date('2025-04-10T18:00:00+05:30').getTime()));
        await insertRows('payment_schedule', [
          { schedule_id: `PS-${p.opportunity_id}-A`, opportunity_id: p.opportunity_id, tranche: 'advance', amount_due_inr: adv, due_at: advDue.toISOString(), is_simulated: false, note: 'Standard terms applied on confirmation in app: 50% within 14 days' },
          { schedule_id: `PS-${p.opportunity_id}-B`, opportunity_id: p.opportunity_id, tranche: 'balance', amount_due_inr: confirmedVal - adv, due_at: '2025-04-10T18:00:00+05:30', is_simulated: false, note: 'Standard terms applied on confirmation in app: balance 2 days before fest' },
        ]);
      }
    }
    await log('opportunity', p.opportunity_id, 'update_opportunity', { from: { stage: last.stage, proposed: last.proposed_value_inr }, to: row, reason: p.reason || null }, p.actor);
    return { ok: true, history_id: row.history_id, stage, proposed_value_inr: proposed, confirmed_value_inr: confirmedVal, effective_at };
  },

  async record_payment(p) {
    must(p.opportunity_id && Number(p.amount_inr) > 0, 'opportunity_id and positive amount_inr required');
    const row = { payment_id: id('PAY'), opportunity_id: p.opportunity_id, amount_inr: Math.round(Number(p.amount_inr)), received_at: p.received_date ? istEndOf(p.received_date) : now(), method: p.method || 'bank_transfer', is_simulated: false, note: p.note || 'Recorded in app' };
    await insertRows('payments_received', [row]);
    await log('payment', p.opportunity_id, 'record_payment', row, p.actor);
    return { ok: true, payment: row };
  },

  async update_campaign(p) {
    must(p.sponsor_campaign_id, 'sponsor_campaign_id required');
    const allowed = ['status', 'budget_inr', 'spent_inr', 'notes', 'owner_name'];
    const patch = Object.fromEntries(Object.entries(p).filter(([k, v]) => allowed.includes(k) && v !== undefined && v !== null && v !== ''));
    must(Object.keys(patch).length, 'nothing to update');
    if (patch.status) must(['active', 'paused', 'stopped', 'scaling'].includes(patch.status), 'status must be active|paused|stopped|scaling');
    patch.updated_at = now();
    const { data: before } = await sb().from('sponsor_campaigns').select('*').eq('sponsor_campaign_id', p.sponsor_campaign_id).single();
    must(before, `Unknown campaign ${p.sponsor_campaign_id}`);
    const { error } = await sb().from('sponsor_campaigns').update(patch).eq('sponsor_campaign_id', p.sponsor_campaign_id);
    if (error) throw error;
    await log('campaign', p.sponsor_campaign_id, 'update_campaign', { before: Object.fromEntries(Object.keys(patch).map((k) => [k, before[k]])), after: patch, reason: p.reason || null }, p.actor);
    return { ok: true, updated: patch };
  },

  async create_task(p) {
    must(p.title, 'title required');
    const row = { task_id: id('TK'), title: p.title, description: p.description || null, owner_name: p.owner_name || null, due_at: p.due_date || null, status: p.status || 'todo', priority: p.priority || 'medium', related_type: p.related_type || 'none', related_id: p.related_id || null, created_by: p.created_by === 'ai_copilot' ? 'ai_copilot' : 'user', rationale: p.rationale || null };
    await insertRows('tasks', [row]);
    await log('task', row.task_id, 'create_task', row, p.actor);
    return { ok: true, task: row };
  },

  async update_task(p) {
    must(p.task_id, 'task_id required');
    const allowed = ['title', 'description', 'owner_name', 'due_at', 'status', 'priority'];
    const patch = Object.fromEntries(Object.entries(p).filter(([k]) => allowed.includes(k)));
    if (p.due_date) patch.due_at = p.due_date;
    patch.updated_at = now();
    const { error } = await sb().from('tasks').update(patch).eq('task_id', p.task_id);
    if (error) throw error;
    await log('task', p.task_id, 'update_task', patch, p.actor);
    return { ok: true, updated: patch };
  },

  async delete_task(p) {
    must(p.task_id, 'task_id required');
    const { error } = await sb().from('tasks').delete().eq('task_id', p.task_id);
    if (error) throw error;
    await log('task', p.task_id, 'delete_task', {}, p.actor);
    return { ok: true };
  },

  async update_target(p) {
    must(p.confirmed_partnerships_goal || p.qualified_brands_goal || p.cash_collected_goal_inr, 'give at least one goal');
    const { data: cur } = await sb().from('targets').select('*').order('effective_at', { ascending: false });
    const row = {
      effective_at: p.effective_date ? `${p.effective_date}T00:00:01+05:30` : now(),
      qualified_brands_goal: Number(p.qualified_brands_goal || cur.find((x) => x.qualified_brands_goal)?.qualified_brands_goal),
      confirmed_partnerships_goal: Number(p.confirmed_partnerships_goal || cur.find((x) => x.confirmed_partnerships_goal)?.confirmed_partnerships_goal),
      cash_collected_goal_inr: p.cash_collected_goal_inr ? Number(p.cash_collected_goal_inr) : cur.find((x) => x.cash_collected_goal_inr)?.cash_collected_goal_inr || null,
      signed_value_goal_inr: p.signed_value_goal_inr ? Number(p.signed_value_goal_inr) : cur.find((x) => x.signed_value_goal_inr)?.signed_value_goal_inr || null,
      target_version: p.target_version || 'User-revised plan', source: 'user',
    };
    await insertRows('targets', [row]);
    await log('target', row.target_version, 'update_target', row, p.actor);
    return { ok: true, target: row };
  },

  // Restore the original provided dataset (+ labelled simulations). Deletes all user changes.
  async reset_demo_data(p, seedIn) {
    must(p.confirm === 'RESET', 'send confirm: "RESET"');
    let seed = seedIn;
    if (!seed) {
      const { data, error } = await sb().from('seed_bundle').select('table_name, rows');
      if (error) throw error;
      seed = Object.fromEntries(data.map((r) => [r.table_name, r.rows]));
    }
    must(seed && seed.brands?.length, 'seed bundle missing: run node scripts/seed.js once');
    const order = ['change_log', 'tasks', 'payments_received', 'payment_schedule', 'activations', 'opportunity_history', 'opportunities', 'brand_qualification', 'interactions', 'contacts', 'sponsor_campaigns', 'brands', 'targets', 'team'];
    for (const tb of order) {
      const key = { change_log: 'id', targets: 'id' }[tb];
      const col = key || Object.keys(seed[tb]?.[0] || { id: 1 })[0];
      const { error } = key ? await sb().from(tb).delete().gte(key, 0) : await sb().from(tb).delete().neq(col, '__none__');
      if (error) throw new Error(`clear ${tb}: ${error.message}`);
    }
    for (const tb of [...order].reverse()) if (seed[tb]?.length) await insertRows(tb, seed[tb]);
    await log('system', 'all', 'reset_demo_data', { tables: TABLES.length }, p.actor);
    return { ok: true };
  },
};

export async function runAction(name, payload, seed) {
  const fn = ACTIONS[name];
  if (!fn) throw Object.assign(new Error(`Unknown action ${name}`), { status: 400 });
  return fn(payload || {}, seed);
}
export { loadAll };
