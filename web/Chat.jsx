import React, { useEffect, useRef, useState } from 'react';
import { Activity, ArrowUp, Check, ChevronRight, Heart, Sparkles, X } from 'lucide-react';
import './chat.css';
import { rememberReport } from './reports.mjs';
import { animate } from 'animejs';
import { Photo } from './Photo.jsx';

const demo = 'Save Arc Headphones';
const prompts = ['Headphones under ₹10,000', 'Compare Arc and Moss', 'Return policy'];
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

async function post(path, body, signal) {
  const response = await fetch(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal,
  });
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}

function Trace({ trace }) {
  return <details>
    <summary>Save details</summary>
    <code>State: {trace.state}<br />Next: {trace.next}<br />Executions: {trace.executions}</code>
  </details>;
}

export default function Chat({ products, close, onProduct, onSave, onLab, initial = '' }) {
  const [history, setHistory] = useState([]);
  const [draft, setDraft] = useState('');
  const [live, setLive] = useState(false);
  const [busy, setBusy] = useState('');
  const [failure, setFailure] = useState(null);
  const [blocked, setBlocked] = useState(false);
  const [report, setReport] = useState(false);
  const context = useRef([]);
  const pending = useRef(null);
  const input = useRef(null);
  const log = useRef(null);
  const check = useRef(null);
  const closeRef = useRef(close);
  closeRef.current = close;

  function append(entry) {
    setHistory(previous => [...previous, entry]);
  }

  async function request(turn, runChecks = false) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const { signal } = controller;
    setFailure(null);
    setBusy(runChecks ? 'Running StreamCheck…' : 'Mira is thinking…');
    try {
      if (runChecks) {
        const result = await post('/api/runs', {}, signal);
        if (signal.aborted) return;
        if (import.meta.hosted) rememberReport(result);
        setReport(true);
        const row = result.rows?.find(r => r.reason === 'length');
        if (row?.verified !== true || row.fixedNew?.next !== 'accepted') {
          setFailure({ text: 'StreamCheck couldn’t verify the repair. Messages are still blocked.' });
          return;
        }
        setBusy('Checking the repaired conversation…');
      }
      const reply = await post('/api/chat', turn, signal);
      if (signal.aborted) return;
      const { text, ids, action, trace, fallback } = reply;
      if (!Array.isArray(reply.context) || !Array.isArray(ids) || typeof text !== 'string') throw new Error('Invalid reply');
      const repaired = turn.mode === 'repaired';
      if (turn.mode === 'interrupted' && !trace) throw new Error('Missing interruption trace');
      if (repaired && !(trace?.next === 'accepted' && trace.state === 'output-error' && trace.executions === 0)) {
        setFailure({ text: 'Mira couldn’t confirm a safe recovery. Messages are still blocked.', trace });
        return;
      }
      context.current = reply.context;
      const stuck = trace && trace.next !== 'accepted';
      setBlocked(Boolean(stuck));
      append({ text, ids, trace, stuck, repaired, fallback, message: turn.message });
      if (action === 'save' && turn.mode === 'normal' && trace?.executions === 1 && trace.state === 'output-available') {
        ids.forEach(id => onSave(id));
      }
    } catch {
      if (!signal.aborted) setFailure({
        text: runChecks ? 'Couldn’t complete the check. Messages are still blocked.' : 'Couldn’t get a reply. Check your connection and try again.',
        turn,
      });
    } finally {
      if (!signal.aborted) {
        pending.current = null;
        setBusy('');
      }
    }
  }

  function send(value, mode = 'normal') {
    const message = value.trim().slice(0, 350);
    if (!message || blocked || pending.current) return;
    append({ user: true, text: message });
    request({ message, mode, context: context.current, live: mode === 'normal' && live });
  }

  useEffect(() => {
    const opener = document.activeElement;
    input.current.focus({ preventScroll: true });
    const escape = event => {
      if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing && !document.querySelector('dialog[open]')) closeRef.current();
    };
    document.addEventListener('keydown', escape);
    // Defer the initial turn so a Strict Mode effect replay cannot submit twice.
    const timer = setTimeout(() => {
      if (initial === 'demo') send(demo, 'interrupted');
      else if (initial) send(initial);
    }, 0);
    return () => {
      clearTimeout(timer);
      pending.current?.abort();
      document.removeEventListener('keydown', escape);
      if (document.activeElement === document.body) opener?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    log.current.scrollTop = log.current.scrollHeight;
    const bubble = log.current.querySelector('.mira-reply:last-of-type');
    if (bubble && !busy && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      animate(bubble,{translateY:[6,0],opacity:[0.65,1],duration:260,ease:'outCubic'});
    }
    if (!busy && history.length && (document.activeElement === document.body || log.current.contains(document.activeElement))) {
      (blocked ? check : input).current?.focus({ preventScroll: true });
    }
  }, [history, busy, failure, blocked, live]);

  const disabled = blocked || Boolean(busy);
  const latest = history.at(-1);
  return <section className="mira" role="dialog" aria-label="Chat with Mira">
    <header>
      <span className="mira-avatar"><Sparkles size={21} /></span>
      <div><strong>Mira</strong><small>Morrow shopping assistant</small></div>
      <button type="button" aria-label="Close chat" onClick={close}><X size={20} /></button>
    </header>
    <div className="mira-log" ref={log} role="log" aria-label="Conversation" aria-live="polite">
      <div className="mira-bubble">Hi, I’m Mira. I can find pieces in your budget, compare products, or save a favorite to your wishlist.</div>
      <div className="mira-prompts">
        {prompts.map(prompt => <button key={prompt} disabled={disabled} onClick={() => send(prompt)}>{prompt}</button>)}
      </div>
      {history.map((item, index) => item.user ?
        <div key={index} className="mira-user"><span className="mira-sr">You: </span>{item.text}</div> :
        <div className="mira-reply" key={index}>
          <div className="mira-bubble">
            <span className="mira-sr">Mira: </span>{item.text}
            {!import.meta.hosted && item.fallback && <small>Live AI unavailable · Answered locally</small>}
          </div>
          {item.ids.map(id => {
            const product = products.find(p => p.id === id);
            return product && <div className="mira-product" key={id}>
              <button onClick={() => onProduct(id)}>
                <Photo product={product}/><span><small>{product.dept}</small><b>{product.name}</b></span>
                {rupees.format(product.price)}<ChevronRight size={15} />
              </button>
              <button aria-label={`Save ${product.name}`} title="Save to wishlist" disabled={disabled}
                onClick={() => send(`Save ${product.name}`)}><Heart size={17} /></button>
            </div>;
          })}
          {item.stuck && <div className="mira-issue"><b>Saving…</b> Interrupted before completion. The next message was blocked.</div>}
          {item.repaired && <div className="mira-success"><Check size={16} /> Chat restored. The item wasn’t saved.</div>}
          {item.trace && <Trace trace={item.trace} />}
          {item.repaired && latest === item && <button className="mira-action" disabled={disabled}
            onClick={() => send(item.message)}>Retry save</button>}
        </div>)}
      {busy && <small role="status">{busy}</small>}
      {failure && <div className="mira-issue" role="alert">
        {failure.text}
        {failure.trace && <Trace trace={failure.trace} />}
        {!blocked && <button className="mira-action" onClick={() => request(failure.turn)}>Retry</button>}
      </div>}
      {blocked && <button className="mira-action" ref={check} disabled={Boolean(busy)} onClick={() => request({
        message: latest.message, context: context.current, live: false, mode: 'repaired',
      }, true)}><Activity size={16} />Run StreamCheck</button>}
      {report && <button className="mira-link" onClick={onLab}>View report <ChevronRight size={14} /></button>}
    </div>
    <footer>
      <div className="mira-options">
        {import.meta.hosted ? <strong>Catalog mode</strong> : <button role="switch" aria-checked={live} aria-describedby="mira-mode" disabled={disabled}
          onClick={() => setLive(!live)}><span />Live AI</button>}
        <button disabled={disabled} onClick={() => send(demo, 'interrupted')}><Activity size={14} />Test interrupted save</button>
      </div>
      <small id="mira-mode">{import.meta.hosted ? 'Catalog answers only. Saves use the real AI SDK with simulated provider events.' : <>{!live && 'Local search. '}Live AI sends your question and selected products to Tirion. No tools.</>}</small>
      <form onSubmit={event => {
        event.preventDefault();
        if (!disabled && draft.trim()) {
          send(draft);
          setDraft('');
          input.current.focus();
        }
      }}>
        <input ref={input} aria-label="Message Mira" maxLength={350} disabled={blocked} value={draft}
          placeholder={blocked ? 'Blocked · Run StreamCheck' : 'Ask Mira about a product'}
          onChange={event => setDraft(event.target.value)} />
        <button type="submit" aria-label="Send message" disabled={disabled || !draft.trim()}><ArrowUp size={19} /></button>
      </form>
    </footer>
  </section>;
}
