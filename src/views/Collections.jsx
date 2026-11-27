import React, { useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import { Card, Kpi, QuickTask, Tag } from './common.jsx';
import { PaymentForm } from './Pipeline.jsx';
import { inr, lakh, d, pct } from '../api.js';

export default function Collections({ data, asOf, refresh, notify }) {
  const [filter, setFilter] = useState('unpaid');
  const [open, setOpen] = useState(null);
  const k = data.kpis;
  const rows = data.tranches.filter((x) => (filter === 'all' ? true : filter === 'unpaid' ? x.unpaid_inr > 0 : x.status === filter)).sort((a, b) => b.days_overdue - a.days_overdue || b.unpaid_inr - a.unpaid_inr);
  const aging = Object.entries(data.receivables_aging_inr).map(([name, v]) => ({ name, lakh: +(v / 1e5).toFixed(2) }));
  const colors = ['#bcd0ff', '#5c8dff', '#0055ff', '#0a0a0a', '#a3a3a3'];
  return (
    <div className="grid">
      <div className="kpis">
        <Kpi label="Confirmed cash value" tag="source" value={lakh(k.confirmed_cash_value_inr)} sub={`excludes ${lakh(k.confirmed_in_kind_value_inr)} in-kind`} />
        <Kpi label="Received (to date)" tag="simulated" value={lakh(k.cash_received_inr)} sub={`${pct(k.collection_rate_pct)} collection rate`} />
        <Kpi label="Received before fest" tag="simulated" value={lakh(k.cash_received_before_fest_inr)} />
        <Kpi label="Outstanding" tag="simulated" value={lakh(k.outstanding_inr)} />
        <Kpi label="Overdue" tag="simulated" value={lakh(k.overdue_inr)} tone={k.overdue_inr ? 'warn' : ''} />
        <Kpi label={`Overdue > ${data.config.THRESHOLDS.overdueDaysEscalate} days (escalate)`} tag="simulated" value={lakh(data.tranches.filter((x) => x.status === 'overdue' && x.days_overdue > data.config.THRESHOLDS.overdueDaysEscalate).reduce((s, x) => s + x.unpaid_inr, 0))} sub={`${data.tranches.filter((x) => x.status === 'overdue' && x.days_overdue > data.config.THRESHOLDS.overdueDaysEscalate).length} tranches`} />
      </div>
      <Card title="Receivables aging (unpaid, ₹ lakh)" right={<Tag kind="simulated" />}>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={aging} margin={{ left: -10 }}><CartesianGrid stroke="#efefec" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="lakh" name="₹ lakh">{aging.map((_, i) => <Cell key={i} fill={colors[i]} />)}</Bar></BarChart>
        </ResponsiveContainer>
        <p className="fine">Terms used for every cash deal: 50% advance within 14 days of confirmation, balance due 10 Apr (2 days before the fest). This follows Shaastra MoU practice. The provided dataset has no payment records, so seed receipts are simulated. Payments you record here are stored as real entries.</p>
      </Card>
      <Card title="Why this screen exists">
        <ul className="plain">
          <li>The brief scores <b>cash collected before the fest</b>, not signed value.</li>
          <li>Shaastra learning: renewing sponsors get less follow-up and build up arrears (one paid ~₹20L of 3–4 years' dues in one go). PSUs sign early but pay late.</li>
          <li>So every unpaid tranche has an owner, a due date and an age, reviewed weekly. Anything overdue by more than {data.config.THRESHOLDS.overdueDaysEscalate} days is escalated.</li>
        </ul>
      </Card>
      <Card title={`Payment tranches (${rows.length})`} className="span2" right={
        <div className="filters"><select value={filter} onChange={(e) => setFilter(e.target.value)}><option value="unpaid">Unpaid</option><option value="overdue">Overdue</option><option value="upcoming">Upcoming</option><option value="paid">Paid</option><option value="all">All</option></select></div>}>
        <div className="scroll">
          <table className="tbl wide">
            <thead><tr><th>Brand</th><th>Campaign</th><th>Owner</th><th>Tranche</th><th>Due</th><th>Amount</th><th>Paid</th><th>Unpaid</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {rows.map((x) => (
                <React.Fragment key={x.opportunity_id + x.tranche}>
                  <tr>
                    <td><b>{x.brand_name}</b><div className="muted small">{x.opportunity_id}</div></td><td>{x.campaign_name}</td><td>{x.owner_name}</td><td>{x.tranche}</td><td>{d(x.due_at)}</td>
                    <td>{inr(x.amount_due_inr)}</td><td>{inr(x.paid_inr)}</td><td><b>{inr(x.unpaid_inr)}</b></td>
                    <td><span className={`chip ${x.status === 'paid' ? 'ok' : x.status === 'overdue' ? (x.days_overdue > 7 ? 'bad' : 'mid') : 'neutral'}`}>{x.status}{x.days_overdue ? ` · ${x.days_overdue}d` : ''}</span></td>
                    <td className="nowrap">{x.unpaid_inr > 0 && <><button className="sm" onClick={() => setOpen({ k: x.opportunity_id + x.tranche, kind: 'pay', x })}>Record payment</button>{' '}<button className="sm ghost" onClick={() => setOpen({ k: x.opportunity_id + x.tranche, kind: 'task', x })}>Follow-up task</button></>}</td>
                  </tr>
                  {open?.k === x.opportunity_id + x.tranche && <tr className="editrow"><td colSpan={10}>
                    {open.kind === 'pay' ? <PaymentForm opp={x.opportunity_id} suggested={x.unpaid_inr} asOf={asOf} refresh={refresh} notify={notify} close={() => setOpen(null)} />
                      : <QuickTask team={data.team} notify={notify} defaults={{ title: `Collect ${x.tranche} ${inr(x.unpaid_inr)} from ${x.brand_name}`, owner_name: x.owner_name || '', priority: x.days_overdue > 7 ? 'high' : 'medium', related_type: 'opportunity', related_id: x.opportunity_id }} onDone={() => { setOpen(null); refresh(); }} />}
                  </td></tr>}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
