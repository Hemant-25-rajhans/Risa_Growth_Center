import React, { useEffect, useRef, useState } from 'react';
import { askCopilot, mutate, label } from '../api.js';

const SUGGEST = [
  'Are we on track for cash before the fest? What is the gap?',
  'Which campaigns should we scale, change or stop, and why?',
  'Who owes us money right now, and since when?',
  'Where is the biggest drop-off in the funnel?',
  'What changed between 1 Mar and 10 Apr?',
  'Create follow-up tasks for the overdue payments.',
  'How much sponsorship cash did we receive in our bank account?',
];

// tiny, safe markdown: **bold**, bullet lines, line breaks
function Md({ text }) {
  const lines = String(text).split('\n');
  const out = []; let list = [];
  const inline = (s, k) => s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, i) => p.startsWith('**') ? <b key={k + i}>{p.slice(2, -2)}</b> : p.startsWith('`') ? <code key={k + i}>{p.slice(1, -1)}</code> : p);
  lines.forEach((l, i) => {
    const m = l.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)/);
    if (m) { list.push(<li key={i}>{inline(m[1], i)}</li>); return; }
    if (list.length) { out.push(<ul key={`u${i}`}>{list}</ul>); list = []; }
    if (l.trim().startsWith('#')) out.push(<p key={i}><b>{inline(l.replace(/^#+\s*/, ''), i)}</b></p>);
    else if (l.trim()) out.push(<p key={i}>{inline(l, i)}</p>);
  });
  if (list.length) out.push(<ul key="ul-end">{list}</ul>);
  return <div className="md">{out}</div>;
}

function Pending({ p, onDone, notify }) {
  const [state, setState] = useState('pending');
  const go = async () => {
    setState('saving');
    try { await mutate(p.action, { ...p.payload, actor: 'user via AI copilot' }); setState('done'); notify('Saved'); onDone(); } catch (e) { setState('pending'); notify(`Error: ${e.message}`); }
  };
  const fields = Object.entries(p.payload).filter(([k]) => !['created_by', 'rationale'].includes(k));
  return (
    <div className={`pending ${state}`}>
      <div className="ph">Proposed: <b>{label(p.action)}</b></div>
      <dl>{fields.map(([k, v]) => <React.Fragment key={k}><dt>{label(k)}</dt><dd>{String(v)}</dd></React.Fragment>)}</dl>
      {p.rationale && <div className="why">Why: {p.rationale}</div>}
      {state === 'done' ? <div className="okmsg">✓ Saved to the database</div> : state === 'dismissed' ? <div className="muted">Dismissed</div> : (
        <div className="pa"><button disabled={state === 'saving'} onClick={go}>{state === 'saving' ? 'Saving…' : 'Confirm'}</button><button className="ghost" onClick={() => setState('dismissed')}>Dismiss</button></div>
      )}
    </div>
  );
}

export default function Copilot({ asOf, refresh, notify, onClose }) {
  const [msgs, setMsgs] = useState(() => { try { return JSON.parse(localStorage.getItem('rgc-chat') || '[]'); } catch { return []; } });
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { try { localStorage.setItem('rgc-chat', JSON.stringify(msgs.slice(-40))); } catch { /* storage unavailable */ } end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs]);

  const send = async (text) => {
    const q = (text ?? input).trim();
    if (!q || busy) return;
    const next = [...msgs, { role: 'user', text: q }];
    setMsgs(next); setInput(''); setBusy(true);
    try {
      const r = await askCopilot(next.map(({ role, text: t }) => ({ role, text: t })), asOf);
      setMsgs([...next, { role: 'assistant', text: r.reply, trace: r.trace, pending: r.pending_actions, model: r.model, asOf }]);
    } catch (e) {
      setMsgs([...next, { role: 'assistant', text: `Sorry, I could not reach the analyst service: ${e.message}`, error: true }]);
    }
    setBusy(false);
  };

  return (
    <aside className="copilot">
      <div className="ch"><div><b><span className="live" />RISA Copilot</b><small>Live data · as of {asOf}</small></div><div><button className="sm ghost" onClick={() => setMsgs([])}>Clear</button><button className="sm ghost" onClick={onClose}>✕</button></div></div>
      <div className="msgs">
        {!msgs.length && (
          <div className="intro">
            <p>Ask about funnel performance, campaigns, deals, collections or tasks. Every number comes from a database query and is labelled <i>source</i>, <i>simulated</i> or <i>assumption</i>. Changes are only proposed: you confirm them.</p>
            <div className="eyebrow" style={{ margin: '14px 0 4px' }}>Try asking</div>
            {SUGGEST.map((s, i) => <button key={s} className="sugg" onClick={() => send(s)}><span className="n">{String(i + 1).padStart(2, '0')}</span>{s}</button>)}
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`msg ${m.role} ${m.error ? 'err' : ''}`}>
            {m.role === 'assistant' ? <Md text={m.text} /> : <p>{m.text}</p>}
            {m.pending?.map((p) => <Pending key={p.id} p={p} onDone={refresh} notify={notify} />)}
            {m.trace?.length > 0 && (
              <details className="trace"><summary>How I got this ({m.trace.length} data calls{m.asOf ? `, as of ${m.asOf}` : ''})</summary>
                <ol>{m.trace.map((t, j) => <li key={j} className={t.ok ? '' : 'bad'}><code>{t.tool}</code> {Object.keys(t.args || {}).length ? <span className="muted">{JSON.stringify(t.args)}</span> : null} → {t.summary}</li>)}</ol>
              </details>
            )}
          </div>
        ))}
        {busy && <div className="msg assistant thinking"><span className="spinner" /> Querying live data…</div>}
        <div ref={end} />
      </div>
      <form className="ask" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea rows={2} value={input} placeholder="Ask a question or tell me what to do…" onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button disabled={busy || !input.trim()}>Send</button>
      </form>
    </aside>
  );
}
