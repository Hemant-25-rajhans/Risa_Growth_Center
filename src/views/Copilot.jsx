import React, { useEffect, useMemo, useRef, useState } from 'react';
import { askCopilot, mutate, label } from '../api.js';

// Intent commands: what the user wants done, grouped by the kind of work.
const INTENTS = [
  { group: 'Diagnose', items: [
    { k: 'On track?', q: 'Are we on track for cash before the fest? What is the gap?' },
    { k: 'Scale / stop', q: 'Which campaigns should we scale, change or stop, and why?' },
    { k: 'Funnel drop-off', q: 'Where is the biggest drop-off in the funnel?' },
  ] },
  { group: 'Act', items: [
    { k: 'Chase overdue advances', q: 'Create follow-up tasks for the overdue payments.' },
    { k: 'Plan renewal outreach', q: 'Draft tasks to contact the top 10 confirmed partners by value about renewal, with owners and due dates.' },
  ] },
  { group: 'Verify', items: [
    { k: 'What reached the bank?', q: 'How much sponsorship cash did we receive in our bank account?' },
    { k: '1 Mar vs 10 Apr', q: 'What changed between 1 Mar and 10 Apr?' },
    { k: 'Next-edition plan', q: 'What is the next-edition cash target, base and stretch, and which bets is it built on?' },
  ] },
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

// Visible step trace: every data call the copilot made, in order.
function Steps({ trace, asOf }) {
  const [open, setOpen] = useState(true);
  if (!trace?.length) return null;
  return (
    <div className="steps">
      <button type="button" className="steps-h" onClick={() => setOpen(!open)}>
        <span>{trace.length} step{trace.length > 1 ? 's' : ''} · live data{asOf ? ` · as of ${asOf}` : ''}</span><span>{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && (
        <ol>{trace.map((t, j) => (
          <li key={j} className={t.ok ? '' : 'bad'}>
            <span className="dot">{j + 1}</span>
            <div><code>{t.tool}</code>{Object.keys(t.args || {}).length ? <span className="args">{JSON.stringify(t.args)}</span> : null}<div className="sum">{t.summary}</div></div>
          </li>
        ))}</ol>
      )}
    </div>
  );
}

function ActionBody({ p }) {
  const fields = Object.entries(p.payload).filter(([k]) => !['created_by', 'rationale'].includes(k));
  return (
    <>
      <dl>{fields.map(([k, v]) => <React.Fragment key={k}><dt>{label(k)}</dt><dd>{String(v)}</dd></React.Fragment>)}</dl>
      {p.rationale && <div className="why">Why: {p.rationale}</div>}
    </>
  );
}

export default function Copilot({ asOf, refresh, notify, onClose }) {
  const [msgs, setMsgs] = useState(() => { try { return JSON.parse(localStorage.getItem('rgc-chat') || '[]'); } catch { return []; } });
  const [status, setStatus] = useState(() => { try { return JSON.parse(localStorage.getItem('rgc-actions') || '{}'); } catch { return {}; } });
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [queueOpen, setQueueOpen] = useState(true);
  const end = useRef(null);
  useEffect(() => { try { localStorage.setItem('rgc-chat', JSON.stringify(msgs.slice(-40))); } catch { /* storage unavailable */ } end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs]);
  useEffect(() => { try { localStorage.setItem('rgc-actions', JSON.stringify(status)); } catch { /* storage unavailable */ } }, [status]);

  // Approval queue: every drafted action across the conversation that is still waiting.
  const allActions = useMemo(() => msgs.flatMap((m) => m.pending || []), [msgs]);
  const queue = allActions.filter((p) => (status[p.id] || 'pending') === 'pending' || status[p.id] === 'saving');

  const decide = async (p, choice) => {
    if (choice === 'dismiss') { setStatus((s) => ({ ...s, [p.id]: 'dismissed' })); return; }
    setStatus((s) => ({ ...s, [p.id]: 'saving' }));
    try { await mutate(p.action, { ...p.payload, actor: 'user via AI copilot' }); setStatus((s) => ({ ...s, [p.id]: 'done' })); notify('Saved'); refresh(); }
    catch (e) { setStatus((s) => ({ ...s, [p.id]: 'pending' })); notify(`Error: ${e.message}`); }
  };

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
    <aside className="copilot console">
      <div className="ch">
        <div><b><span className="live" />RISA Copilot</b><small>Console · live data · as of {asOf}</small></div>
        <div className="ch-r">
          <span className={`qbadge ${queue.length ? 'on' : ''}`} title="Actions waiting for your approval">{queue.length} to approve</span>
          <button className="sm ghost" onClick={() => { setMsgs([]); setStatus({}); }}>Clear</button>
          <button className="sm ghost" onClick={onClose}>✕</button>
        </div>
      </div>

      <div className="intents">
        {INTENTS.map((g) => (
          <div key={g.group} className="ig">
            <span className="igl">{g.group}</span>
            {g.items.map((it) => <button key={it.k} className="intent" disabled={busy} title={it.q} onClick={() => send(it.q)}>{it.k}</button>)}
          </div>
        ))}
      </div>

      <div className="msgs">
        {!msgs.length && (
          <div className="intro">
            <p><b>Say what you want done.</b> I query the live database for every answer, show each step I took, and label numbers as <i>source</i>, <i>simulated</i> or <i>assumption</i>.</p>
            <p>Anything that changes data is only drafted. It waits in the approval queue until you confirm it.</p>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`msg ${m.role} ${m.error ? 'err' : ''}`}>
            {m.role === 'assistant' && <Steps trace={m.trace} asOf={m.asOf} />}
            {m.role === 'assistant' ? <Md text={m.text} /> : <p>{m.text}</p>}
            {m.pending?.map((p) => {
              const st = status[p.id] || 'pending';
              return (
                <div key={p.id} className={`pending mini ${st}`}>
                  <span className="ph">{label(p.action)}</span>
                  <span className="t">{p.payload.title || p.payload.description || p.payload.opportunity_id || p.payload.sponsor_campaign_id || ''}</span>
                  <span className={`qst qst-${st}`}>{st === 'done' ? 'Saved' : st === 'dismissed' ? 'Dismissed' : st === 'saving' ? 'Saving…' : 'In queue ↓'}</span>
                </div>
              );
            })}
          </div>
        ))}
        {busy && <div className="msg assistant thinking"><span className="spinner" /> Running steps on live data…</div>}
        <div ref={end} />
      </div>

      {queue.length > 0 && (
        <div className="queue">
          <button type="button" className="q-h" onClick={() => setQueueOpen(!queueOpen)}>
            <span>Approval queue · {queue.length} waiting</span><span>{queueOpen ? 'Hide' : 'Show'}</span>
          </button>
          {queueOpen && (
            <div className="q-list">
              {queue.map((p) => (
                <div key={p.id} className="q-item">
                  <div className="ph"><b>{label(p.action)}</b></div>
                  <ActionBody p={p} />
                  <div className="pa">
                    <button disabled={status[p.id] === 'saving'} onClick={() => decide(p, 'confirm')}>{status[p.id] === 'saving' ? 'Saving…' : 'Confirm'}</button>
                    <button className="ghost" disabled={status[p.id] === 'saving'} onClick={() => decide(p, 'dismiss')}>Dismiss</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <form className="ask" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <span className="prompt">›</span>
        <textarea rows={2} value={input} placeholder="Tell me what you want done, e.g. “chase the biggest overdue advance”" onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button disabled={busy || !input.trim()}>Run</button>
      </form>
    </aside>
  );
}
