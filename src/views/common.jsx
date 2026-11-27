import React, { useState } from 'react';
import { mutate } from '../api.js';

export const Tag = ({ kind }) => {
  const m = { source: ['src', 'Source data'], simulated: ['sim', 'Simulated'], assumption: ['asm', 'Assumption'], user: ['usr', 'User-edited'] }[kind];
  return <span className={`tag ${m[0]}`} title={m[1]}>{m[1]}</span>;
};

export function Kpi({ label, value, sub, goal, progress, tag, tone }) {
  return (
    <div className={`kpi ${tone || ''}`}>
      <div className="kpi-top"><span>{label}</span>{tag && <Tag kind={tag} />}</div>
      <div className="kpi-val">{value}</div>
      {goal && <div className="kpi-goal">{goal}</div>}
      {progress != null && <div className="bar"><i style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} className={progress >= 100 ? 'ok' : progress >= 75 ? 'mid' : 'low'} /></div>}
      {sub && <div className="kpi-sub">{sub}</div>}
    </div>
  );
}

export const Signal = ({ s }) => {
  const m = { scale: ['ok', 'Scale'], scale_but_fix_collections: ['mid', 'Scale + fix collections'], stop_or_change: ['bad', 'Stop / change'], fix_collections: ['mid', 'Fix collections'], watch: ['neutral', 'Watch'] }[s] || ['neutral', s];
  return <span className={`chip ${m[0]}`}>{m[1]}</span>;
};

export function Card({ title, children, right, className }) {
  return <section className={`card ${className || ''}`}>{(title || right) && <div className="card-h"><h3>{title}</h3>{right}</div>}{children}</section>;
}

// Small modal-like inline form used for tasks from any screen
export function QuickTask({ defaults, onDone, notify, team }) {
  const [f, setF] = useState({ title: '', owner_name: '', due_date: '', priority: 'medium', ...defaults });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!f.title) return;
    setBusy(true);
    try { await mutate('create_task', f); notify('Task created'); onDone(); } catch (e) { notify(`Error: ${e.message}`); }
    setBusy(false);
  };
  return (
    <div className="quick">
      <input placeholder="Task title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <select value={f.owner_name} onChange={(e) => setF({ ...f, owner_name: e.target.value })}><option value="">Owner…</option>{(team || []).map((t) => <option key={t.owner_id}>{t.owner_name}</option>)}</select>
      <input type="date" value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} />
      <select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}><option>high</option><option>medium</option><option>low</option></select>
      <button disabled={busy} onClick={save}>Add task</button>
      <button className="ghost" onClick={onDone}>Cancel</button>
    </div>
  );
}
