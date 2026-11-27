import React from 'react';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';
import { Kpi, Card, Signal, Tag } from './common.jsx';
import { inr, lakh, pct, d } from '../api.js';

export default function Overview({ data, setView }) {
  const k = data.kpis;
  const p = data.projection;
  const max = data.funnel[0]?.brands || 1;
  const attention = [
    ...data.tranches.filter((x) => x.status === 'overdue' && x.days_overdue > 7).map((x) => ({ type: 'Overdue payment', what: `${x.brand_name} · ${x.tranche}`, detail: `${inr(x.unpaid_inr)} overdue ${x.days_overdue} days`, go: 'collections' })),
    ...data.campaigns.filter((c) => c.signal === 'stop_or_change').map((c) => ({ type: 'Campaign', what: c.campaign_name, detail: c.signal_reasons.join('; '), go: 'campaigns' })),
    ...data.opportunities.filter((o) => ['proposal_sent', 'negotiating'].includes(o.stage) && o.days_in_stage > 21).map((o) => ({ type: 'Stalled deal', what: `${o.brand_name} (${o.stage.replace('_', ' ')})`, detail: `${o.days_in_stage} days in stage · ${inr(o.proposed_value_inr)}`, go: 'pipeline' })),
  ];
  const trend = data.trend.map((w) => ({ ...w, week: d(w.week), cum_confirmed_value_l: +(w.cum_confirmed_value_inr / 1e5).toFixed(2), cum_cash_l: +(w.cum_cash_inr / 1e5).toFixed(2) }));
  return (
    <div className="grid">
      <div className="kpis">
        <Kpi label="Cash collected before fest" tag="simulated" value={lakh(k.cash_received_before_fest_inr)} goal={k.cash_goal_inr ? `Goal ${lakh(k.cash_goal_inr)} (assumption)` : 'No cash goal set for this date'} progress={k.cash_goal_inr ? (100 * k.cash_received_before_fest_inr) / k.cash_goal_inr : null} sub={`${pct(k.collection_rate_pct)} of confirmed cash value collected so far`} tone="primary" />
        <Kpi label="Confirmed partnerships" tag="source" value={k.confirmed_partnerships} goal={`Goal ${k.confirmed_partnerships_goal ?? '—'} · ${k.target_version || ''}`} progress={k.confirmed_partnerships_goal ? (100 * k.confirmed_partnerships) / k.confirmed_partnerships_goal : null} sub={`${k.in_kind_deals} in-kind (no cash)`} />
        <Kpi label="Qualified brands" tag="source" value={k.qualified_brands} goal={`Goal ${k.qualified_brands_goal ?? '—'}`} progress={k.qualified_brands_goal ? (100 * k.qualified_brands) / k.qualified_brands_goal : null} sub={`${k.brands_contacted} of ${k.brands_in_research} brands contacted`} />
        <Kpi label="Confirmed value" tag="source" value={lakh(k.confirmed_value_inr)} sub={`Cash ${lakh(k.confirmed_cash_value_inr)} · In-kind ${lakh(k.confirmed_in_kind_value_inr)}`} goal={k.signed_value_goal_inr ? `Signed goal ${lakh(k.signed_value_goal_inr)} (assumption)` : null} />
        <Kpi label="Outstanding / overdue" tag="simulated" value={lakh(k.outstanding_inr)} sub={`${lakh(k.overdue_inr)} overdue`} tone={k.overdue_inr > 0 ? 'warn' : ''} />
        <Kpi label="Open pipeline" tag="source" value={lakh(k.open_pipeline_inr)} sub={`${k.open_opportunities} open deals · weighted ${lakh(k.weighted_pipeline_inr)}`} />
      </div>

      {p && (
        <Card title="Projection: cash before the fest" right={<Tag kind="assumption" />} className="span2">
          <div className="proj">
            <div><span>Collected so far</span><b>{lakh(p.collected_so_far_inr)}</b></div>
            <div>+<span>Expected from unpaid tranches</span><b>{lakh(p.expected_from_unpaid_tranches_inr)}</b></div>
            <div>+<span>Expected advances from open pipeline</span><b>{lakh(p.expected_from_open_pipeline_advances_inr)}</b></div>
            <div className="eq">=<span>Projected by {d('2025-04-12')}</span><b>{lakh(p.projected_cash_before_fest_inr)}</b></div>
            {k.cash_goal_inr && <div className={p.projected_cash_before_fest_inr >= k.cash_goal_inr ? 'ok' : 'bad'}>{p.projected_cash_before_fest_inr >= k.cash_goal_inr ? 'On track' : `Gap ${lakh(k.cash_goal_inr - p.projected_cash_before_fest_inr)}`} vs goal</div>}
          </div>
          <p className="fine">{p.assumptions}</p>
        </Card>
      )}

      <Card title="Brand funnel (distinct brands)" right={<span className="muted">{k.days_to_fest > 0 ? `${k.days_to_fest} days to fest` : 'after fest'}</span>}>
        <div className="funnel">
          {data.funnel.map((s) => (
            <div key={s.step} className="frow">
              <div className="fl">{s.step}</div>
              <div className="fb"><i style={{ width: `${(100 * s.brands) / max}%` }} /><span>{s.brands}</span></div>
              <div className="fc">{s.conv_from_prev_pct != null ? `${s.conv_from_prev_pct}%` : ''}</div>
            </div>
          ))}
        </div>
        <p className="fine">Last step uses simulated payments. % = conversion from the previous step.</p>
      </Card>

      <Card title="Weekly progress">
        <ResponsiveContainer width="100%" height={260}>
          <ComposedChart data={trend} margin={{ left: -10, right: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" />
            <XAxis dataKey="week" tick={{ fontSize: 11 }} />
            <YAxis yAxisId="l" tick={{ fontSize: 11 }} unit="L" />
            <YAxis yAxisId="r" orientation="right" tick={{ fontSize: 11 }} allowDecimals={false} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar yAxisId="r" dataKey="confirmations" name="Confirmations / week" fill="#c7d2fe" />
            <Line yAxisId="l" dataKey="cum_confirmed_value_l" name="Cumulative confirmed (₹L)" stroke="#4338ca" strokeWidth={2} dot={false} />
            <Line yAxisId="l" dataKey="cum_cash_l" name="Cumulative cash (₹L, simulated)" stroke="#0f766e" strokeWidth={2} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </Card>

      <Card title="Campaign signals" right={<button className="link" onClick={() => setView('campaigns')}>Open campaigns →</button>}>
        <table className="tbl">
          <thead><tr><th>Campaign</th><th>Opps</th><th>Won</th><th>Win %</th><th>Cash</th><th>Signal</th></tr></thead>
          <tbody>{data.campaigns.map((c) => <tr key={c.campaign_id}><td>{c.campaign_name}</td><td>{c.opportunities}</td><td>{c.confirmed}</td><td>{pct(c.win_rate_pct)}</td><td>{lakh(c.cash_received_inr)}</td><td><Signal s={c.signal} /></td></tr>)}</tbody>
        </table>
      </Card>

      <Card title={`Needs attention (${attention.length})`}>
        {!attention.length ? <p className="muted">Nothing flagged for this date.</p> : (
          <ul className="attn">{attention.slice(0, 12).map((a, i) => <li key={i} onClick={() => setView(a.go)}><b>{a.type}</b> · {a.what}<span>{a.detail}</span></li>)}</ul>
        )}
      </Card>
    </div>
  );
}
