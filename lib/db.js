// Server-only data access. Uses the Supabase service_role key, which never reaches the browser.
import { createClient } from '@supabase/supabase-js';

export const TABLES = ['team', 'targets', 'brands', 'contacts', 'sponsor_campaigns', 'interactions', 'brand_qualification',
  'opportunities', 'opportunity_history', 'activations', 'payment_schedule', 'payments_received', 'tasks', 'change_log'];

let client;
export function sb() {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set');
    client = createClient(url, key, { auth: { persistSession: false } });
  }
  return client;
}

async function readAll(table) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb().from(table).select('*').range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

export async function loadAll() {
  const entries = await Promise.all(TABLES.map(async (tb) => [tb, await readAll(tb)]));
  return Object.fromEntries(entries);
}

export async function insertRows(table, rows) {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await sb().from(table).insert(rows.slice(i, i + 500));
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}
