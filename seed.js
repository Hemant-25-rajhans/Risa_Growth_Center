// One-time load: reads supabase/seed/*.json (built by supabase/build_seed.py from the provided
// Sponsor_Dataset.xlsx), stores it as the restore snapshot, then loads all tables.
// Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/seed.js
import fs from 'fs';
import path from 'path';
import { sb } from '../lib/db.js';
import { runAction } from '../lib/actions.js';

const dir = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'supabase', 'seed');
const seed = Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => [f.replace('.json', ''), JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))]));
for (const [table_name, rows] of Object.entries(seed)) {
  const { error } = await sb().from('seed_bundle').upsert({ table_name, rows });
  if (error) throw new Error(`seed_bundle ${table_name}: ${error.message}`);
}
console.log('snapshot stored for', Object.keys(seed).length, 'tables');
console.log(await runAction('reset_demo_data', { confirm: 'RESET', actor: 'seed-script' }, seed));
