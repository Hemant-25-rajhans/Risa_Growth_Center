import { loadAll } from '../lib/db.js';
import { chat } from '../lib/copilot.js';
import { send, readBody, asOfFrom } from './_util.js';
import { DEFAULT_AS_OF } from '../lib/config.js';

export const config = { maxDuration: 60 };
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  try {
    const { messages, as_of } = await readBody(req);
    const db = await loadAll();
    const out = await chat({ db, messages, asOf: asOfFrom(as_of, DEFAULT_AS_OF) });
    send(res, 200, out);
  } catch (e) { send(res, 500, { error: e.message }); }
}
