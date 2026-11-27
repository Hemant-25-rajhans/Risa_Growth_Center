import React, { useMemo, useState } from 'react';
import { Card, QuickTask, Tag } from './common.jsx';
import { inr, d, STAGES, label, mutate } from '../api.js';

function Editor({ o, asOf, refresh, notify, close }) {
  const [f, setF] = useState({ stage: o.stage, proposed_value_inr: o.proposed_value_inr, effective_date: asOf });
  const save = async () => {
    try { const r = await mutate('update_opportunity', { opportunity_id: o.opportunity_id, ...f, proposed_value_inr: Number(f.proposed_value_inr) }); notify(`Saved: ${label(r.stage)} effective ${f.effective_date}`); close(); refresh(); } catch (e) { notify(`Error: ${e.message}`); }
  };
  return (
    <div className="quick">
      <label>Stage <select value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value })}>{STAGES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></label>
      <label>Value ₹ <input type="number" value={f.proposed_value_inr} onChange={(e) => setF({ ...f, proposed_value_inr: e.target.value })} /></label>
      <label>Effective <input type="date" value={f.effective_date} onChange={(e) => setF({ ...f, effective_date: e.target.value })} /></label>
      <button onClick={save}>Save new version</button><button className="ghost" onClick={close}>Cancel</button>
      <span className="muted small">History is kept: this adds a new stage version, it never overwrites.</span>
    </div>
  );
}

export function PaymentForm({ opp, asOf, refresh, notify, close, suggested }) {
  const [f, setF] = useState({ amount_inr: suggested || '', received_date: asOf, note: '' });
  const save = async () => {
    try { await mutate('record_payment', { opportunity_id: opp, ...f }); notify('Payment recorded'); close(); refresh(); } catch (e) { notify(`Error: ${e.message}`); }
  };
  return (
    <div className="quick">
      <label>Amount ₹ <input type="number" value={f.amount_inr} onChange={(e) => setF({ ...f, amount_inr: e.target.value })} /></label>
      <label>Received <input type="date" value={f.received_date} onChange={(e) => setF({ ...f, received_date: e.target.value })} /></label>
      <input className="grow" placeholder="Note (UTR / reference)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
      <button onClick={save}>Record payment</button><button className="ghost" onClick={close}>Cancel</button>
    </div>
  );
}

export default function Pipeline({ data, asOf, refresh, notify }) {
  const [stage, setStage] = useState('open');
  const [camp, setCamp] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const rows = useMemo(() => data.opportunities
    .filter((o) => (stage === 'all' ? true : stage === 'open' ? ['prospecting', 'contacted', 'proposal_sent', 'negotiating'].includes(o.stage) : o.stage === stage))
    .filter((o) => !camp || o.campaign_id === camp)
    .filter((o) => !q || o.brand_name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.proposed_value_inr - a.proposed_value_inr), [data, stage, camp, q]);
  const counts = STAGES.map((s) => [s, data.stage_counts[s]?.count || 0, data.stage_counts[s]?.proposed_value_inr || 0]);
  return (
    <div className="grid one">
      <div className="stages">{counts.map(([s, n, v]) => <button key={s} className={stage === s ? 'on' : ''} onClick={() => setStage(s)}><span>{label(s)}</span><b>{n}</b><small>{inr(v)}</small></button>)}</div>
      <Card title={`Opportunities (${rows.length})`} right={
        <div className="filters">
          <select value={stage} onChange={(e) => setStage(e.target.value)}><option value="open">Open</option><option value="all">All</option>{STAGES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
          <select value={camp} onChange={(e) => setCamp(e.target.value)}><option value="">All campaigns</option>{data.campaign_master.map((c) => <option key={c.sponsor_campaign_id} value={c.sponsor_campaign_id}>{c.campaign_name}</option>)}</select>
          <input placeholder="Search brand" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>}>
        <div className="scroll">
          <table className="tbl wide">
            <thead><tr><th>Brand</th><th>Campaign</th><th>Owner</th><th>Type</th><th>Stage</th><th>Days in stage</th><th>Value</th><th>Win prob.</th><th>Cash received</th><th></th></tr></thead>
            <tbody>
              {rows.map((o) => (
                <React.Fragment key={o.opportunity_id}>
                  <tr>
                    <td><b>{o.brand_name}</b><div className="muted small">{o.opportunity_id}{o.user_edited && <> · <Tag kind="user" /></>}</div></td>
                    <td>{o.campaign_name}</td><td>{o.owner_name}</td>
                    <td>{o.support_type === 'cash' ? 'Cash' : <span className="chip neutral">In-kind</span>}</td>
                    <td><span className={`stage s-${o.stage}`}>{label(o.stage)}</span></td>
                    <td className={o.days_in_stage > 21 && ['proposal_sent', 'negotiating'].includes(o.stage) ? 'hot' : ''}>{o.days_in_stage ?? '—'}</td>
                    <td>{inr(o.stage === 'partner_confirmed' ? o.confirmed_value_inr : o.proposed_value_inr)}</td>
                    <td>{o.win_probability != null ? <span title={o.win_probability_basis}>{Math.round(o.win_probability * 100)}%</span> : '—'}</td>
                    <td>{o.support_type === 'cash' && o.stage === 'partner_confirmed' ? <>{inr(o.cash_received_inr)}{o.has_simulated_payments && <span className="muted small"> sim</span>}</> : '—'}</td>
                    <td className="nowrap">
                      <button className="sm" onClick={() => setOpen({ id: o.opportunity_id, kind: 'edit' })}>Update</button>{' '}
                      {o.stage === 'partner_confirmed' && o.support_type === 'cash' && <button className="sm ghost" onClick={() => setOpen({ id: o.opportunity_id, kind: 'pay' })}>+ Payment</button>}{' '}
                      <button className="sm ghost" onClick={() => setOpen({ id: o.opportunity_id, kind: 'task' })}>+ Task</button>
                    </td>
                  </tr>
                  {open?.id === o.opportunity_id && (
                    <tr className="editrow"><td colSpan={10}>
                      {open.kind === 'edit' && <Editor o={o} asOf={asOf} refresh={refresh} notify={notify} close={() => setOpen(null)} />}
                      {open.kind === 'pay' && <PaymentForm opp={o.opportunity_id} asOf={asOf} refresh={refresh} notify={notify} close={() => setOpen(null)} />}
                      {open.kind === 'task' && <QuickTask team={data.team} notify={notify} defaults={{ related_type: 'opportunity', related_id: o.opportunity_id, title: `${o.brand_name}: `, owner_name: o.owner_name || '' }} onDone={() => { setOpen(null); refresh(); }} />}
                    </td></tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
        <p className="fine">Win probability = campaign's own record when it has ≥3 decided deals, otherwise an assumed stage probability (hover for basis). Days in stage are measured to the selected date.</p>
      </Card>
    </div>
  );
}
