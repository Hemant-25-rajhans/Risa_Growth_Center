import { loadAll } from '../lib/db.js';
import { snapshot, dataCoverage } from '../lib/metrics.js';
import { DEFAULT_AS_OF, THRESHOLDS, STAGE_WIN_PROB } from '../lib/config.js';
import { send, asOfFrom } from './_util.js';

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, 'http://x');
    const asOf = asOfFrom(url.searchParams.get('as_of'), DEFAULT_AS_OF);
    const db = await loadAll();
    const snap = snapshot(db, asOf);
    send(res, 200, {
      ...snap,
      campaign_master: db.sponsor_campaigns,
      tasks: [...db.tasks].sort((a, b) => String(a.due_at || '9').localeCompare(String(b.due_at || '9'))),
      team: db.team,
      change_log: [...db.change_log].sort((a, b) => b.id - a.id).slice(0, 50),
      payments: db.payments_received,
      coverage: dataCoverage(db),
      config: { THRESHOLDS, STAGE_WIN_PROB },
    });
  } catch (e) { send(res, 500, { error: e.message }); }
}
