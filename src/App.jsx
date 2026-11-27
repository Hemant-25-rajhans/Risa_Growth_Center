import React, { useCallback, useEffect, useState } from 'react';
import { getDashboard } from './api.js';
import Overview from './views/Overview.jsx';
import Campaigns from './views/Campaigns.jsx';
import Pipeline from './views/Pipeline.jsx';
import Collections from './views/Collections.jsx';
import Tasks from './views/Tasks.jsx';
import DataNotes from './views/DataNotes.jsx';
import Copilot from './views/Copilot.jsx';

const VIEWS = [
  ['overview', 'Overview'], ['campaigns', 'Campaigns'], ['pipeline', 'Pipeline'],
  ['collections', 'Collections'], ['tasks', 'Tasks'], ['data', 'Data & assumptions'],
];
const PRESETS = [['2025-01-31', 'End Jan'], ['2025-03-01', '1 Mar'], ['2025-03-15', 'Revised plan'], ['2025-04-10', 'Pre-fest'], ['2025-04-20', 'Data end']];

export default function App() {
  const [view, setView] = useState('overview');
  const [asOf, setAsOf] = useState('2025-04-10');
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(true);
  const [toast, setToast] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try { setData(await getDashboard(asOf)); setErr(null); } catch (e) { setErr(e.message); }
    setLoading(false);
  }, [asOf]);
  useEffect(() => { refresh(); }, [refresh]);
  const notify = (m) => { setToast(m); setTimeout(() => setToast(null), 3500); };
  const ctx = { data, asOf, refresh, notify, setView };

  return (
    <div className={`shell ${copilotOpen ? 'with-copilot' : ''}`}>
      <aside className="nav">
        <div className="brand"><div className="word">RISA</div><small>Growth Center · Sponsorship</small></div>
        {VIEWS.map(([k, l], i) => <button key={k} className={view === k ? 'active' : ''} onClick={() => setView(k)}><span className="n">{String(i + 1).padStart(2, '0')}</span>{l}</button>)}
        <div className="nav-foot">
          <div className="goal"><div className="eyebrow">North star</div>Maximise sponsorship <b>cash collected before the fest</b>, 12–13 Apr 2025.</div>
          <button className="ghost" onClick={() => setCopilotOpen((o) => !o)}>{copilotOpen ? 'Hide' : 'Open'} AI copilot</button>
        </div>
      </aside>
      <main>
        <header className="topbar">
          <div>
            <div className="eyebrow">CampusFest 2025 · Chennai · Synthetic data · Snapshot = end of day IST</div>
            <h1>{VIEWS.find((v) => v[0] === view)[1]}</h1>
          </div>
          <div className="asof">
            <label>As of</label>
            <input type="date" min="2025-01-15" max="2025-04-20" value={asOf} onChange={(e) => e.target.value && setAsOf(e.target.value)} />
            <div className="presets">{PRESETS.map(([v, l]) => <button key={v} className={asOf === v ? 'on' : ''} onClick={() => setAsOf(v)}>{l}</button>)}</div>
            {loading && <span className="spinner" />}
          </div>
        </header>
        {err && <div className="error">Could not load data: {err}</div>}
        {!data ? <div className="loading">Loading…</div> : (
          <div className="content">
            {view === 'overview' && <Overview {...ctx} />}
            {view === 'campaigns' && <Campaigns {...ctx} />}
            {view === 'pipeline' && <Pipeline {...ctx} />}
            {view === 'collections' && <Collections {...ctx} />}
            {view === 'tasks' && <Tasks {...ctx} />}
            {view === 'data' && <DataNotes {...ctx} />}
          </div>
        )}
      </main>
      {copilotOpen && <Copilot asOf={asOf} refresh={refresh} notify={notify} onClose={() => setCopilotOpen(false)} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
