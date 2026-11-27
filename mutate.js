import { runAction } from '../lib/actions.js';
import { send, readBody } from './_util.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  try {
    const { action, payload } = await readBody(req);
    const out = await runAction(action, payload);
    send(res, 200, out);
  } catch (e) { send(res, e.status || 500, { error: e.message }); }
}
