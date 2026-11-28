import React, { useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';
import { Card, Signal, Tag, QuickTask } from './common.jsx';
import { inr, lakh, pct, mutate } from '../api.js';

function CampaignRow({ c, master, refresh, notify, team }) {
  const [edit, setEdit] = useState(false);
  const [task, setTask] = useState(false);
  const [f, setF] = useState({ status: master.status, budget_inr: master.budget_inr, spent_inr: master.spent_inr, notes: master.notes || '' });
  const save = async () => {
    try { await mutate('update_campaign', { sponsor_campaign_id: c.campaign_id, ...f, budget_inr: Number(f.budget_inr), spent_inr: Number(f.spent_inr) }); notify('Campaign updated'); setEdit(false); refresh(); } catch (e) { notify(`Error: ${e.message}`); }
  };
  return (
    <>
      <tr>
        <td><b>{c.campaign_name}</b><div className="muted small">{c.channel} · {c.owner_name}</div></td>
        <td><span className={`status ${c.status}`}>{c.status}</span></td>
        <td>{c.brands_touched}</td><td>{c.brands_responded} <span className="muted small">({pct(c.response_rate_pct)})</span></td><td>{c.meetings_held}</td><td>{c.qualified_brands}</td>
        <td>{c.opportunities}</td><td>{c.confirmed}</td><td>{c.lost_or_withdrawn}</td><td>{pct(c.win_rate_pct)}</td>
        <td>{lakh(c.confirmed_value_inr)}</td><td>{lakh(c.cash_received_inr)}<div className="muted small">{pct(c.collection_rate_pct)} collected</div></td>
        <td>{lakh(c.weighted_pipeline_inr)}<div className="muted small">of {lakh(c.open_pipeline_inr)} open</div></td>
        <td>{inr(c.spent_inr)}<div className="muted small">of {inr(c.budget_inr)}</div></td>
        <td>{c.cost_per_confirmed_deal_inr != null ? inr(c.cost_per_confirmed_deal_inr) : '—'}</td>
        <td><Signal s={c.signal} /><div className="muted small">{c.signal_reasons.join('; ')}</div></td>
        <td className="nowrap"><button className="sm" onClick={() => setEdit(!edit)}>Edit</button> <button className="sm ghost" onClick={() => setTask(!task)}>+ Task</button></td>
      </tr>
      {c.bottleneck && <tr className="sub"><td colSpan={17}>Weakest step: <b>{c.bottleneck.stage}</b> ({c.bottleneck.to}/{c.bottleneck.from} = {Math.round(c.bottleneck.rate * 100)}%)</td></tr>}
      {edit && (
        <tr className="editrow"><td colSpan={17}>
          <div className="quick">
            <label>Status <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{['active', 'scaling', 'paused', 'stopped'].map((s) => <option key={s}>{s}</option>)}</select></label>
            <label>Budget ₹ <input type="number" value={f.budget_inr} onChange={(e) => setF({ ...f, budget_inr: e.target.value })} /></label>
            <label>Spent ₹ <input type="number" value={f.spent_inr} onChange={(e) => setF({ ...f, spent_inr: e.target.value })} /></label>
            <input className="grow" placeholder="Notes / reason" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
            <button onClick={save}>Save</button><button className="ghost" onClick={() => setEdit(false)}>Cancel</button>
          </div>
        </td></tr>
      )}
      {task && <tr className="editrow"><td colSpan={17}><QuickTask team={team} notify={notify} defaults={{ related_type: 'campaign', related_id: c.campaign_id, title: `${c.campaign_name}: ` }} onDone={() => { setTask(false); refresh(); }} /></td></tr>}
    </>
  );
}

export default function Campaigns({ data, refresh, notify }) {
  const SHORT = { SC01: 'Cold email', SC02: 'Warm intros', SC03: 'LinkedIn', SC04: 'Inbound form', SC05: 'Creator refs', SC06: 'Revival' };
  const chart = data.campaigns.map((c) => ({ name: SHORT[c.campaign_id] || c.campaign_name, confirmed: +(c.confirmed_value_inr / 1e5).toFixed(2), cash: +(c.cash_received_inr / 1e5).toFixed(2), pipeline: +(c.weighted_pipeline_inr / 1e5).toFixed(2) }));
  const th = data.config.THRESHOLDS;
  return (
    <div className="grid one">
      <Card title="Value by campaign (₹ lakh)">
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={chart} margin={{ left: -10 }}>
            <CartesianGrid stroke="#efefec" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} /><Tooltip /><Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="confirmed" name="Confirmed value" fill="#0055ff" /><Bar dataKey="cash" name="Cash received (simulated)" fill="#0a0a0a" /><Bar dataKey="pipeline" name="Weighted open pipeline" fill="#bcd0ff" />
          </BarChart>
        </ResponsiveContainer>
      </Card>
      <Card title="Campaign performance & controls" right={<span className="tags"><Tag kind="source" /> funnel · <Tag kind="simulated" /> cash · <Tag kind="assumption" /> budget/spend</span>}>
        <div className="scroll">
          <table className="tbl wide">
            <thead><tr><th>Campaign</th><th>Status</th><th>Brands</th><th>Responded</th><th>Meetings</th><th>Qualified</th><th>Opps</th><th>Won</th><th>Lost</th><th>Win %</th><th>Confirmed</th><th>Cash</th><th>Weighted pipeline</th><th>Spend</th><th>₹ / deal</th><th>Signal</th><th></th></tr></thead>
            <tbody>{data.campaigns.map((c) => <CampaignRow key={c.campaign_id} c={c} master={data.campaign_master.find((m) => m.sponsor_campaign_id === c.campaign_id)} refresh={refresh} notify={notify} team={data.team} />)}</tbody>
          </table>
        </div>
        <p className="fine">Signal rules (Slide 3): judge only with ≥{th.minOppsToJudge} opportunities; {th.minOppsToJudge}+ opportunities and 0 won, or win rate &lt;{th.stopWinRate * 100}% on ≥{th.minDecidedToJudge} decided deals → stop or change; win rate ≥{th.scaleWinRate * 100}% with ≥3 wins → scale; collection rate &lt;{th.minCollectionRate * 100}% → fix collections; spend per deal &gt;₹{th.maxCostPerDealInr.toLocaleString('en-IN')} → review spend.</p>
      </Card>
    </div>
  );
}
