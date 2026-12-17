import React,{useEffect,useRef,useState} from 'react';
import {Activity, ArrowUpRight, ChevronDown, Grid2X2, Heart, Search, ShoppingBag, Truck, X, Sparkles} from 'lucide-react';
import {filterProducts} from './browse.mjs';
import {Photo} from './Photo.jsx';
import {bounce} from './motion.js';

export const departments=['Electronics','Fashion','Home','Beauty','Sports','Groceries'];
export const money=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0});

export function Wordmark(){
 return <span className="morrowLogo"><svg aria-hidden="true" viewBox="0 0 45 34" fill="none">
    <path d="M4 28 11 9C12.7 4 19 4 19.2 9.8L19.8 24C20 29 22.7 29.2 24.4 24.5L30.3 9C32.2 4 38.4 4.2 38.8 10L40.4 28" stroke="currentColor" strokeWidth="7.6" strokeLinecap="round"/>
 </svg>morrow</span>;
}

function itemCount(n){return `${n} ${n===1?'item':'items'}`;}

function SearchBox({products,search,filters,show}){
 const [value,setValue]=useState(filters.query);
 const [open,setOpen]=useState(false);
 const [index,setIndex]=useState(-1);
 const field=useRef(null);
 const term=value.trim();
 const options=term?filterProducts(products,{query:term}).slice(0,5):[];
 const popular=['Headphones','Sneakers','Lamps','Under ₹2,000'];
 // Each browse action supplies fresh filters, even when Home clears an unsubmitted draft.
 useEffect(()=>{setValue(filters.query);setOpen(false);setIndex(-1);},[filters]);
 useEffect(()=>{
   function shortcut(e) {
     if (e.key!=='/' || e.altKey || e.ctrlKey || e.metaKey ||
       e.target.closest('input,textarea,select,dialog,[contenteditable]') || document.querySelector('dialog[open]'))return;
     e.preventDefault();field.current?.focus();
   }
   document.addEventListener('keydown',shortcut);
   return ()=>document.removeEventListener('keydown',shortcut);
 },[]);
 function finish(keyword){
   setOpen(false);setIndex(-1);setValue(keyword);field.current?.blur();search(keyword);
 }
 function choose(p) {
   setOpen(false);setIndex(-1);field.current?.blur();show(p);
 }
 function keydown(event) {
   if(event.nativeEvent.isComposing)return;
   if(!options.length || !['ArrowDown','ArrowUp'].includes(event.key))return;
   event.preventDefault();setOpen(true);
   setIndex(i=>event.key==='ArrowDown'?(i+1)%options.length:(i<=0?options.length-1:i-1));
 }
 return <form role="search" className="searchForm" onKeyDown={e=>{
    if(e.key==='Escape' && !e.nativeEvent.isComposing){
      e.preventDefault();field.current.focus();setOpen(false);setIndex(-1);
    }
  }} onBlur={e=>{
    if(!e.currentTarget.contains(e.relatedTarget))setOpen(false);
  }} onSubmit={e=>{e.preventDefault();if(open&&options[index])choose(options[index]);else finish(term);}}>
   <button aria-label="Search" type="submit" className="goSearch"><Search size={20}/></button>
   <input ref={field} type="search" role="combobox" autoComplete="off" aria-label="Search products"
     aria-expanded={open} aria-controls="suggestions" aria-autocomplete="list"
     aria-activedescendant={open&&options[index]?'result-'+index:undefined}
     value={value} placeholder="Search products or brands" maxLength={120}
     onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)}
     onChange={e=>{setValue(e.target.value);setIndex(-1);setOpen(true);}} onKeyDown={keydown}/>
   {value?<button type="button" aria-label="Clear search" onClick={()=>{setValue('');finish('');}}><X size={18}/></button>:<kbd>/</kbd>}
   {open&&<div className="searchMenu">
     <div className="searchCaption">{term?'Matching products':'Popular searches'}</div>
     <div id="suggestions" role="listbox" aria-label="Products">
     {options.map((p,i)=><button id={'result-'+i} type="button" key={p.id} role="option" aria-selected={index===i}
        onMouseDown={e=>e.preventDefault()} onClick={()=>choose(p)}>
        <Photo product={p}/><span>{p.name}</span><b>{money.format(p.price)}</b>
     </button>)}
     </div>
     {term?<button className="searchFull" type="button" onClick={()=>finish(term)}>Search for “{term}” <ArrowUpRight size={17}/></button>:
     popular.map(t=><button type="button" key={t} onClick={()=>finish(t)}><Search size={16}/>{t}</button>)}
   </div>}
 </form>;
}

export default function Header({products,onBrowse,filters,show,onChat,onLab,savedCount,open,count,bag}){
 const [menu,setMenu]=useState(false);
 const wish=useRef(null);
 const strip=useRef(null);
 useEffect(()=>{
   const node=strip.current;
   const update=()=>node.classList.toggle('moreRight',node.scrollWidth-node.clientWidth-node.scrollLeft>1);
   const observer=new ResizeObserver(update);
   observer.observe(node);
   node.addEventListener('scroll',update,{passive:true});
   return ()=>{observer.disconnect();node.removeEventListener('scroll',update);};
 },[]);
 const [scroll,setScroll]=useState(false);
 useEffect(()=>{
   function update(){setScroll(window.scrollY>130);}
   window.addEventListener('scroll',update,{passive:true});update();
   return ()=>window.removeEventListener('scroll',update);
 },[]);
 useEffect(()=>{if(savedCount)bounce(wish.current);},[savedCount]);
 const visit=(dept='')=>{setMenu(false);onBrowse({dept});};
 return <>
  <header className={'mast'+(scroll?' scrolling':'')}>
   <div className="wrap headrow">
    <button className="brand" aria-label="Morrow home" onClick={()=>visit()}><Wordmark/></button>
    <SearchBox products={products} filters={filters} search={query=>onBrowse({query})} show={show}/>
    <button className="ask" onClick={()=>onChat('')}><Sparkles size={18} fill="currentColor"/>Ask Mira</button>
    <button className="headAction" ref={wish} aria-label={'Wishlist, '+itemCount(savedCount)} onClick={()=>open('Wishlist')}>
     <Heart/>{savedCount>0&&<sup>{savedCount}</sup>}<span>Wishlist</span>
    </button>
    <button className="headAction" ref={bag} aria-label={'Cart, '+itemCount(count)} onClick={()=>open('Cart')}>
     <ShoppingBag/>{count>0&&<sup>{count}</sup>}<span>Cart</span>
    </button>
   </div>
  </header>
  <nav aria-label="Departments" className="wrap navMain">
   <div className="allMenu" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setMenu(false);}}
    onKeyDown={e=>{if(e.key==='Escape'){setMenu(false);e.currentTarget.firstElementChild.focus();}}}>
    <button aria-expanded={menu} onClick={()=>setMenu(!menu)}><Grid2X2 size={17}/>Shop all<ChevronDown size={15}/></button>
    {menu&&<div className="menuPane"><button onClick={()=>visit()}>All products</button>
      {departments.map(d=><button key={d} onClick={()=>visit(d)}>{d}<span>{products.filter(p=>p.dept===d).length}</span></button>)}</div>}
   </div>
   <div ref={strip} className="departments">{departments.map(d=><button key={d} aria-pressed={filters.dept===d}
       onClick={()=>visit(filters.dept===d?'':d)}>{d}</button>)}</div>
   <span className="delivery"><Truck size={17}/>Free delivery from ₹3,000</span>
   <button className="labLink" aria-label="StreamCheck" onClick={onLab}><Activity size={17}/><span>StreamCheck</span></button>
  </nav>
 </>;
}
