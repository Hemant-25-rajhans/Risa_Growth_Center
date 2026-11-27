import React, { useState } from 'react';
import { Card, QuickTask } from './common.jsx';
import { mutate, d } from '../api.js';

const COLS = [['todo', 'To do'], ['in_progress', 'In progress'], ['blocked', 'Blocked'], ['done', 'Done']];

export default function Tasks({ data, asOf, refresh, notify }) {
  const [adding, setAdding] = useState(false);
  const [owner, setOwner] = useState('');
  const tasks = data.tasks.filter((t) => !owner || t.owner_name === owner);
  const upd = async (task_id, patch) => { try { await mutate('update_task', { task_id, ...patch }); refresh(); } catch (e) { notify(`Error: ${e.message}`); } };
  const del = async (task_id) => { if (!window.confirm('Delete this task?')) return; try { await mutate('delete_task', { task_id }); notify('Task deleted'); refresh(); } catch (e) { notify(`Error: ${e.message}`); } };
  const overdue = (t) => t.status !== 'done' && t.due_at && t.due_at < asOf;
  return (
    <div className="grid one">
      <Card title={`Tasks (${tasks.length})`} right={<div className="filters">
        <select value={owner} onChange={(e) => setOwner(e.target.value)}><option value="">All owners</option>{data.team.map((t) => <option key={t.owner_id}>{t.owner_name}</option>)}</select>
        <button onClick={() => setAdding(!adding)}>+ New task</button></div>}>
        {adding && <QuickTask team={data.team} notify={notify} defaults={{}} onDone={() => { setAdding(false); refresh(); }} />}
        <div className="kanban">
          {COLS.map(([s, l]) => (
            <div key={s} className="col">
              <h4>{l} <span>{tasks.filter((t) => t.status === s).length}</span></h4>
              {tasks.filter((t) => t.status === s).map((t) => (
                <div key={t.task_id} className={`tcard p-${t.priority} ${overdue(t) ? 'late' : ''}`}>
                  <div className="tt">{t.title}</div>
                  {t.description && <div className="td">{t.description}</div>}
                  {t.rationale && t.created_by === 'ai_copilot' && <div className="td why">Why: {t.rationale}</div>}
                  <div className="tm">
                    <span>{t.owner_name || 'Unassigned'}</span><span>{t.due_at ? `Due ${d(t.due_at)}` : 'No date'}{overdue(t) ? ' · overdue' : ''}</span>
                    {t.related_id && <span>↳ {t.related_type} {t.related_id}</span>}
                    {t.created_by === 'ai_copilot' && <span className="chip ai">AI-drafted, user-confirmed</span>}
                  </div>
                  <div className="ta">
                    <select value={t.status} onChange={(e) => upd(t.task_id, { status: e.target.value })}>{COLS.map(([v, x]) => <option key={v} value={v}>{x}</option>)}</select>
                    <select value={t.owner_name || ''} onChange={(e) => upd(t.task_id, { owner_name: e.target.value })}><option value="">Owner…</option>{data.team.map((m) => <option key={m.owner_id}>{m.owner_name}</option>)}</select>
                    <input type="date" value={t.due_at || ''} onChange={(e) => upd(t.task_id, { due_date: e.target.value })} />
                    <button className="sm ghost" onClick={() => del(t.task_id)}>✕</button>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
