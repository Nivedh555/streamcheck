import { animate, createTimeline, stagger, utils } from 'animejs';
import { useLayoutEffect, useRef } from 'react';

export const canMove = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
export function bounce(node) {
  if (!node || !canMove()) return;
  utils.remove(node);
  animate(node, {scale:[1,1.24,0.93,1],duration:390,ease:'outCubic'});
}

// Reposition surviving cards from their old location while new results rise in.
export function useResultsMotion(key) {
  const grid=useRef(null);
  const positions=useRef(new Map());
  useLayoutEffect(()=>{
    const cards=Array.from(grid.current.querySelectorAll('[data-sku]'));
    const current=new Map(cards.map(card=>[card.dataset.sku,[card.offsetLeft,card.offsetTop]]));
    const before=positions.current;
    positions.current=current;
    if (!canMove()) return;
    const fresh=[];
    for(const card of cards) {
      if(card.getBoundingClientRect().top>innerHeight+200) continue;
      const id=card.dataset.sku;
      if (!before.has(id)) {fresh.push(card);continue;}
      const [x,y]=before.get(id);
      const [left,top]=current.get(id);
      if (x!==left || y!==top) animate(card,{
        x:[x-left,0],y:[y-top,0],duration:530,ease:'outQuart'
      });
    }
    if(fresh.length) animate(fresh,{opacity:[0,1],y:[22,0],scale:[0.97,1],
      duration:450,delay:stagger(48),ease:'outCubic'});
    return ()=>{utils.remove(cards);for(const card of cards){card.style.removeProperty('transform');card.style.removeProperty('opacity');}};
  },[key]);
  return grid;
}

const flights=new Map();
export function clearFlights(){
  for(const [ghost,timeline] of flights){
    timeline.revert();
    ghost.remove();
  }
  flights.clear();
}

export function flyToCart(button,cart){
  if (!cart || !canMove()) return;
  const source=button.closest('[data-sku]')?.querySelector('.photo');
  if(!source){bounce(cart);return;}
  const from=source.getBoundingClientRect(),to=cart.getBoundingClientRect();
  const ghost=source.cloneNode(true);
  ghost.setAttribute('aria-hidden','true');
  ghost.classList.add('flight');
  ghost.style.left=from.x+'px';
  ghost.style.top=from.y+'px';
  ghost.style.width=from.width+'px';
  ghost.style.height=from.height+'px';
  document.body.append(ghost);
  const dx=to.x+to.width/2-from.x-from.width/2;
  const dy=to.y+to.height/2-from.y-from.height/2;
  const timeline=createTimeline({onComplete:()=>{flights.delete(ghost);ghost.remove();bounce(cart);}});
  flights.set(ghost,timeline);
  timeline.add(ghost,{scale:[.85,.37],y:[0,-60],rotate:[0,8],duration:180,ease:'outCubic'})
    .add(ghost,{x:dx,y:dy,rotate:-12,scale:.09,duration:430,ease:'inOutCubic'},155)
    .add(ghost,{opacity:0,duration:90},510);
}
