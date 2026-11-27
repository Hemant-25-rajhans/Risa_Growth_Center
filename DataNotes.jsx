import React, { useState } from 'react';
import { Card, Tag } from './common.jsx';
import { mutate } from '../api.js';

export default function DataNotes({ data, refresh, notify }) {
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const reset = async () => {
    setBusy(true);
    try { await mutate('reset_demo_data', { confirm }); notify('Original data restored'); setConfirm(''); refresh(); } catch (e) { notify(`Error: ${e.message}`); }
    setBusy(false);
  };
  const c = data.coverage;
  return (
    <div className="grid">
      <Card title="Where each number comes from" className="span2">
        <table className="tbl">
          <thead><tr><th>Label</th><th>What</th></tr></thead>
          <tbody>
            <tr><td><Tag kind="source" /></td><td>Provided Sponsor Dataset (synthetic CampusFest 2025): brands, contacts, campaigns, outreach and responses, qualification history, opportunities and stage history, activations, and the two target versions (qualified brands 40→55, partnerships 20→28). Exact import-retry duplicates were removed: 3 interactions, 1 qualification version, 2 opportunity versions.</td></tr>
            <tr><td><Tag kind="simulated" /></td><td>Payment terms and seed receipts. The dataset has no cash receipts ("confirmed value is not proof of bank receipt"). Terms: 50% advance within 14 days, balance by 10 Apr. Payment behaviour by channel: warm intros pay the balance late most often, inbound pays most reliably. This is based on the Shaastra sponsorship experience, with a fixed random seed. Result: 71% of cash value received before the fest.</td></tr>
            <tr><td><Tag kind="assumption" /></td><td>Campaign budgets and spend; cash goal ₹17.5L and signed-value goal ₹26L (28 partnerships × ~₹93k average; ~83% of value in cash; 80% of cash collected pre-fest); stage win probabilities; collection probability 0.6; signal thresholds.</td></tr>
            <tr><td><Tag kind="user" /></td><td>Every change made in this app: stage versions, payments, campaign edits, tasks, targets. Stored in Supabase and listed in the change log below.</td></tr>
          </tbody>
        </table>
      </Card>
      <Card title="Definitions">
        <ul className="plain">
          <li><b>Snapshot date</b>: end of that day in IST. History tables use the latest version on or before it, so later outcomes never leak into earlier snapshots.</li>
          <li><b>Confirmed partnership</b>: an opportunity whose latest stage is partner_confirmed.</li>
          <li><b>Qualified brand</b>: latest qualification status is qualified. A reply alone does not count.</li>
          <li><b>Win rate</b>: won / (won + lost + withdrawn).</li>
          <li><b>Collection rate</b>: cash received / confirmed cash value. In-kind deals are excluded.</li>
          <li><b>Attribution</b>: a deal belongs to the campaign it originated from. A brand can be touched by several campaigns.</li>
        </ul>
      </Card>
      <Card title="Data coverage">
        <ul className="plain">
          <li>Window: {c.history_window}</li>
          {Object.entries(c.row_counts).map(([k, v]) => <li key={k}>{k}: {v}</li>)}
          <li>Simulated payments: {c.simulated_payments} · user-recorded payments: {c.user_recorded_payments}</li>
          <li>User-edited opportunity versions: {c.user_edited_opportunity_versions}</li>
        </ul>
      </Card>
      <Card title="Change log (latest 50)" className="span2">
        <div className="scroll short">
          <table className="tbl"><thead><tr><th>When</th><th>Entity</th><th>Action</th><th>By</th></tr></thead>
            <tbody>{data.change_log.map((l) => <tr key={l.id}><td>{new Date(l.changed_at).toLocaleString('en-IN')}</td><td>{l.entity} {l.entity_id}</td><td>{l.action}</td><td>{l.actor || 'user'}</td></tr>)}</tbody></table>
        </div>
      </Card>
      <Card title="Restore original data" className="span2">
        <p>This deletes all changes (tasks, edits, recorded payments) and reloads the provided dataset plus the labelled simulations. Type <b>RESET</b> to confirm.</p>
        <div className="quick"><input value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="RESET" /><button disabled={confirm !== 'RESET' || busy} onClick={reset}>{busy ? 'Restoring…' : 'Restore original data'}</button></div>
      </Card>
    </div>
  );
}
