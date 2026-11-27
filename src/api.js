async function j(r) { const b = await r.json().catch(() => ({})); if (!r.ok) throw new Error(b.error || `HTTP ${r.status}`); return b; }
export const getDashboard = (asOf) => fetch(`/api/dashboard?as_of=${asOf}`).then(j);
export const mutate = (action, payload) => fetch('/api/mutate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, payload }) }).then(j);
export const askCopilot = (messages, as_of) => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages, as_of }) }).then(j);
export const inr = (v) => (v == null || Number.isNaN(v) ? '—' : '₹' + Math.round(v).toLocaleString('en-IN'));
export const lakh = (v) => (v == null ? '—' : `₹${(v / 100000).toFixed(v >= 1e6 ? 1 : 2)}L`);
export const pct = (v) => (v == null ? '—' : `${v}%`);
export const d = (s) => (s ? new Date(s).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' }) : '—');
export const STAGES = ['prospecting', 'contacted', 'proposal_sent', 'negotiating', 'partner_confirmed', 'lost', 'withdrawn'];
export const label = (s) => String(s || '').replace(/_/g, ' ');
