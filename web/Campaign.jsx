import React, {useLayoutEffect, useRef, useState} from 'react';
import {createTimeline, cubicBezier, stagger} from 'animejs';
import {ArrowLeft, ArrowRight, ArrowUpRight} from 'lucide-react';
import './campaign.css';

const slides = [
  {id: 'audio', photo: '/hero-arc.png', edit: 'THE AUDIO EDIT', lines: ['Sound on.', 'World off.']},
  {id: 'sneakers', photo: '/hero-run.png', edit: 'THE SNEAKER EDIT', lines: ['Find your', 'stride.']},
  {id: 'home', photo: '/hero-home.png', edit: 'THE HOME EDIT', lines: ['A warmer', 'welcome.']},
];
const wrap = i => (i + slides.length) % slides.length;
const sweep = cubicBezier(.72, 0, .18, 1);

export function Campaign({onShop}) {
  const root = useRef(null);
  const gesture = useRef(null);
  const motion = useRef(null);
  const [reduced, setReduced] = useState(null);
  const [goal, setGoal] = useState(0);
  const [frame, setFrame] = useState({index: 0, from: null, intro: true});
  const {index, from, intro} = frame;
  const step = delta => setGoal(i => wrap(i + delta));

  useLayoutEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  // Coalesce repeated inputs into one destination without tearing down a live wipe.
  useLayoutEffect(() => {
    if (reduced === null) return;
    if (reduced) {
      if (intro || from !== null || goal !== index) setFrame({index: goal, from: null});
    } else if (motion.current) {
      if (goal !== index) motion.current.speed = 2.6;
    } else if (goal !== index) {
      setFrame({index: goal, from: index});
    }
  }, [goal, index, from, intro, reduced]);

  useLayoutEffect(() => {
    if (reduced !== false || (!intro && from === null)) return;
    const panels = root.current.querySelectorAll('.campaign-panel');
    const incoming = panels[index];
    const timeline = createTimeline({
      autoplay: false,
      onComplete: () => setFrame({index, from: null}),
    });
    motion.current = timeline;
    if (!intro) {
      const outgoing = panels[from];
      const forward = index === wrap(from + 1);
      const closed = forward ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)';
      timeline
        .add(outgoing.querySelector('img'), {
          translateX: ['0%', forward ? '-5%' : '5%'], scale: [1, 1.11], duration: 820, ease: sweep,
        }, 0)
        .add(outgoing.querySelectorAll('.campaign-rise'), {
          translateY: ['0%', '-110%'], duration: 280, delay: stagger(30), ease: 'inCubic',
        }, 0)
        .add(incoming, {clipPath: [closed, 'inset(0% 0% 0% 0%)'], duration: 820, ease: sweep}, 0);
    }
    timeline
      .add(incoming.querySelector('img'), {scale: [1.075, 1], duration: 1250, ease: 'outCubic'}, 0)
      .add(incoming.querySelectorAll('.campaign-rise'), {
        translateY: ['110%', '0%'], duration: 520, delay: stagger(65), ease: 'outQuart',
      }, intro ? 30 : 440)
      .play();
    return () => {
      motion.current = null;
      timeline.revert();
    };
  }, [frame, reduced]);

  function onKeyDown(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    if (event.target.closest('.campaign-cta')) root.current.focus({preventScroll: true});
    step(event.key === 'ArrowRight' ? 1 : -1);
  }

  function startSwipe(event) {
    if (!event.isPrimary || event.pointerType === 'mouse') return;
    gesture.current = {id: event.pointerId, x: event.clientX, y: event.clientY};
  }

  function endSwipe(event) {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    gesture.current = null;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(event.clientY - start.y) * 1.4) return;
    // A swipe starting on a button must not also activate it on release.
    const suppress = e => { e.preventDefault(); e.stopPropagation(); };
    const node = root.current;
    node.addEventListener('click', suppress, {capture: true, once: true});
    setTimeout(() => node.removeEventListener('click', suppress, true), 0);
    step(dx < 0 ? 1 : -1);
  }

  return <section className="campaign" ref={root} aria-label="Featured collections" aria-roledescription="carousel"
    tabIndex={0} onKeyDown={onKeyDown} onPointerDown={startSwipe} onPointerUp={endSwipe}
    onPointerCancel={() => { gesture.current = null; }}>
    <div aria-live="polite" aria-atomic="true">
      {slides.map(({id, photo, edit, lines}, i) => <div key={id} className="campaign-panel"
        aria-hidden={index !== i} data-outgoing={from === i}>
        <img src={photo} alt="" draggable={false} fetchPriority={i === 0 ? 'high' : 'auto'} />
        <div className="campaign-copy">
          <div className="campaign-mask"><div className="campaign-rise campaign-edit">
            {i === 0 && <span className="campaign-wave" aria-hidden="true"><i/><i/><i/><i/><i/></span>}
            {edit}
          </div></div>
          <h1>{lines.map(line => <span key={line} className="campaign-mask">
            <span className="campaign-rise">{line}</span>{' '}
          </span>)}</h1>
          <div className="campaign-mask"><div className="campaign-rise">
            <button type="button" className="campaign-cta" tabIndex={index === i ? 0 : -1}
              onClick={() => onShop(id)}>Shop {id} <ArrowUpRight aria-hidden="true"/></button>
          </div></div>
        </div>
      </div>)}
    </div>
    <div className="campaign-dots">
      {slides.map(({id}, i) => <button key={id} type="button" aria-label={`Show ${id} collection`}
        aria-current={index === i ? 'true' : undefined} onClick={() => setGoal(i)}/>)}
    </div>
    <div className="campaign-arrows">
      <button type="button" aria-label="Previous collection" onClick={() => step(-1)}><ArrowLeft/></button>
      <button type="button" aria-label="Next collection" onClick={() => step(1)}><ArrowRight/></button>
    </div>
  </section>;
}
