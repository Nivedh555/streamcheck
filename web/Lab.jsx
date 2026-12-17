import React, { useEffect, useRef, useState } from 'react';
import {
  Activity, ArrowLeft, ArrowUpRight, CheckCircle2, ChevronDown, ChevronRight,
  CircleAlert, Clock3, Download, FileJson, History, Layers, LoaderCircle,
  MessageSquare, Play, Search, ShieldCheck, ShieldAlert, Terminal, Upload, X,
} from 'lucide-react';
import './lab.css';
import { reports, rememberReport } from './reports.mjs';

const failing = row => ['persistent', 'regression'].includes(row.verdict);
const runPath = id => `/api/runs/${encodeURIComponent(id)}`;

function dateText(value, log = false) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value ?? '');
  return date.toLocaleString(undefined, log
    ? { hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 }
    : { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

async function request(path, signal, body) {
  const response = await fetch(path, {
    signal,
    ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }),
  });
  const data = await response.json();
  if (!response.ok) {
    const message = data?.error?.message ?? data?.error ?? data?.message;
    throw new Error(typeof message === 'string' ? message : `Request failed (${response.status}).`);
  }
  return data;
}

function download(report) {
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `streamcheck-${report.id}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Snapshot({ data, adapted, verified }) {
  const tone = adapted ? (verified ? 'good' : 'bad') : data.error ? 'bad' : '';
  return <section className={`sc-snapshot ${tone}`}>
    <h4>{adapted ? 'After' : 'Before'} <span>{adapted ? 'With adapter' : 'SDK only'}</span></h4>
    <dl>
      <div><dt>UI state</dt><dd><code>{data.state}</code></dd></div>
      <div><dt>Writes</dt><dd>{data.executions}</dd></div>
      <div><dt>Next turn</dt><dd className={data.error ? 'bad' : data.next === 'accepted' ? 'good' : ''}>
        <code>{data.next}</code></dd></div>
      <div><dt>Response roles</dt><dd>{data.roles.join(' → ') || 'None'}</dd></div>
    </dl>
    {data.error && <details><summary>Error message</summary><p>{data.error}</p></details>}
  </section>;
}

function Comparison({ row, observation, sdk, setSdk, onTry }) {
  const after = sdk === 'new' ? row.fixedNew : row.fixedOld;
  return <article className="sc-detail" aria-label="Scenario evidence">
    <div className="sc-line">
      <div><h3 aria-live="polite">{row.label}</h3>
        <div className="sc-meta"><code>{row.client ? 'confirmNote' : 'saveNote'}</code> · {row.client ? 'Client' : 'Server'} · Finish: {row.reason}</div>
      </div>
      <div className="sc-switch" role="group" aria-label="AI SDK version">
        {['old', 'new'].map(key => <button key={key} type="button" aria-pressed={sdk === key}
          onClick={() => setSdk(key)}>SDK {row[key].version}</button>)}
      </div>
    </div>
    {observation && <div className="sc-note">
      <strong>Original trace</strong> · <code>{observation.state}</code> · {observation.finding}
      <p>Below, StreamCheck replays the tool owner and finish reason in a normalized scenario. No original code runs.</p>
    </div>}
    <div className="sc-pair">
      <Snapshot data={row[sdk]} />
      <Snapshot data={after} adapted verified={row.verified} />
    </div>
    <div className="sc-result">
      {row.verified ? <CheckCircle2 className="good" /> : <CircleAlert className="bad" />}
      <div><strong>{row.verified ? 'Adapter verified on both SDKs' : 'Adapter verification failed'}</strong>
        <p>{row.explanation}</p>
        <button type="button" className="sc-link" onClick={onTry}>Try in shop <ArrowUpRight /></button>
      </div>
    </div>
    <section className="sc-sources">
      <h4><Search /> Investigator evidence</h4>
      {row.evidence.map(source => <div key={source.url}>
        <a href={source.url} target="_blank" rel="noreferrer">{source.title} <ArrowUpRight /></a>
        <p>{source.detail}</p>
      </div>)}
    </section>
  </article>;
}

function Results({ report, onTry }) {
  const { rows, summary, gate, observations, events = [], review } = report;
  const [selected, select] = useState(() => (rows.find(failing) || rows[0]).id);
  const [sdk, setSdk] = useState('new');
  const row = rows.find(item => item.id === selected) || rows[0];
  const passed = gate?.passed === true;
  const Shield = passed ? ShieldCheck : ShieldAlert;
  return <>
    <div className="sc-panel sc-metrics">
      {[[Layers, 'Scenarios', summary.total, ''], [CircleAlert, 'Failures', summary.failures, summary.failures ? 'bad' : ''],
        [CheckCircle2, 'Recovered cases', summary.verified, 'good'], [Shield, 'Sonar gate', passed ? 'Passed' : 'Held', passed ? 'good' : 'hold']]
        .map(([Icon, label, value, tone]) => <div key={label}>
          <span><Icon /> {label}</span><strong className={tone}>{value}</strong>
        </div>)}
    </div>
    <div className="sc-panel sc-workspace">
      <div className="sc-list">
        <h3>Scenarios <span>{rows.length}</span></h3>
        <div className="sc-options" role="group" aria-label="Select scenario">
          {rows.map(item => {
            const Icon = failing(item) ? CircleAlert : item.verdict === 'deferred' ? Clock3 : CheckCircle2;
            return <button type="button" key={item.id} aria-pressed={item.id === row.id} onClick={() => select(item.id)}>
              <Icon className={failing(item) ? 'bad' : item.verdict === 'deferred' ? '' : 'good'} />
              <span>{item.label}<small>{item.verdict} · {item.reason}</small></span><ChevronRight />
            </button>;
          })}
        </div>
      </div>
      <Comparison row={row} observation={Object.hasOwn(observations ?? {}, row.id) ? observations[row.id] : null} sdk={sdk} setSdk={setSdk} onTry={onTry} />
    </div>
    <section className="sc-panel sc-audit">
      <h3><Shield className={passed ? 'good' : 'hold'} /> Sonar gate · {passed ? 'Passed' : 'Held'}</h3>
      <p>{gate?.status && <strong>{gate.status} · </strong>}{gate?.detail || 'No gate details reported.'}</p>
      {review && <details><summary>Run review</summary><p>{review}</p></details>}
      <details>
        <summary><Terminal /> Event log ({events.length}) <ChevronDown /></summary>
        {!events.length && <p>No events recorded.</p>}
        <ol>{events.map(({ timestamp, kind, nodeId }, i) => <li key={i}>
          <time title={String(timestamp)}>{dateText(timestamp, true)}</time><code>{kind}</code><span>{nodeId}</span>
        </li>)}</ol>
      </details>
    </section>
  </>;
}

export default function Lab({ onBack, onTry }) {
  const [history, setHistory] = useState([]);
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState('Loading history');
  const [error, setError] = useState('');
  const fileInput = useRef(null);
  const pending = useRef(null);

  async function load(action, input) {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    const { signal } = controller;
    const label = { history: 'Loading history', open: 'Opening run', run: 'Running checks', import: 'Replaying import' }[action];
    setBusy(label);
    setError('');
    try {
      let id = input;
      if (action === 'history') {
        const items = import.meta.hosted ? [...reports] : await request('/api/history', signal);
        if (signal.aborted) return;
        if (!Array.isArray(items)) throw new Error('Invalid run history.');
        setHistory(items);
        if (!items.length) return;
        id = items[0].id;
      }
      const result = action === 'import' ? await request('/api/import', signal, await input.text())
        : action === 'run' ? await request('/api/runs', signal, '{}')
        : import.meta.hosted ? reports.find(item => item.id === id) : await request(runPath(id), signal);
      if (signal.aborted) return;
      if (!result?.summary || !Array.isArray(result.rows) || !result.rows.length ||
          result.rows.some(r => !r?.old || !r.new || !r.fixedOld || !r.fixedNew || !Array.isArray(r.evidence))) {
        throw new Error('The server returned an incomplete report.');
      }
      setReport(result);
      if (action === 'run' || action === 'import') {
        if (import.meta.hosted) {
          rememberReport(result);
          setHistory([...reports]);
          return;
        }
        const { id, createdAt, summary } = result;
        setHistory(items => [{ id, createdAt, summary }, ...items.filter(item => item.id !== id)]);
      }
    } catch (err) {
      if (!signal.aborted) setError(`${label} failed. ${err.message}`);
    } finally {
      if (!signal.aborted) setBusy('');
    }
  }

  useEffect(() => {
    load('history');
    return () => pending.current?.abort();
  }, []);

  return <div className="lab">
    <div className="sc-wrap">
      <div className="sc-line sc-nav">
        <button type="button" className="sc-link" onClick={onBack}><ArrowLeft /> Back to shop</button>
        <button type="button" className="sc-link" onClick={onTry}><MessageSquare /> Try in shop <ArrowUpRight /></button>
      </div>
      <div className="sc-line sc-title">
        <div><h1><span><Activity /></span> StreamCheck</h1>
          <p>Replay chatbot tool calls and verify recovery across AI SDK versions.</p></div>
        <div className="sc-actions">
          {!import.meta.hosted && <><input ref={fileInput} type="file" hidden accept=".json,application/json" onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) load('import', file);
          }} />
          <button type="button" disabled={!!busy} onClick={() => fileInput.current.click()}><Upload /> Import JSON</button></>}
          <button type="button" className="sc-primary" disabled={!!busy} onClick={() => load('run')}><Play fill="currentColor" /> Run checks</button>
        </div>
      </div>
      <div className="sc-line sc-info">
        <p>Real Vercel AI SDK · Synthetic provider events. In the shop, <code>saveNote</code> stores a wishlist product ID. The adapter reports interrupted calls as errors so nothing is written and chat can continue.</p>
        <span>{import.meta.hosted ? 'Last five runs in this tab until reload. Import is local only.' : 'Import sanitized traces only'} · <a href="/sample.json" download><FileJson /> sample.json</a></span>
      </div>
      <div className="sc-line sc-toolbar">
        <label><History /><select aria-label="Run history" disabled={!!busy || !history.length} value={report?.id ?? ''} onChange={e => load('open', e.target.value)}>
          {!report && <option value="" disabled>Run history</option>}
          {history.map(item => <option key={item.id} value={item.id}>{dateText(item.createdAt)} · {item.id}</option>)}
        </select><ChevronDown /></label>
        {report && <button type="button" onClick={() => download(report)}><Download /> Download JSON</button>}
      </div>
      <div role="status">{busy && <div className="sc-notice"><LoaderCircle /> {busy}…</div>}</div>
      {error && <div role="alert" className="sc-notice bad"><CircleAlert /> {error}
        {!report && <button type="button" onClick={() => load('history')}>Retry history</button>}
        <button type="button" aria-label="Dismiss error" onClick={() => setError('')}><X /></button>
      </div>}
      {report ? <Results key={report.id} report={report} onTry={onTry} /> : !busy && !error && <div className="sc-panel sc-empty">
        <Layers /><h2>{history.length ? 'Select a run' : 'No runs yet'}</h2>
        <p>Choose Run checks to replay the default scenarios{!import.meta.hosted && ', or import a sanitized JSON trace'}.</p>
      </div>}
    </div>
  </div>;
}
