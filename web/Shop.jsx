import React, {useLayoutEffect, useEffect, useRef, useState} from 'react';
import {animate} from 'animejs';
import {ArrowRight, ArrowUp, Check, ChevronDown, Heart, Minus, Plus, ShoppingBag, SlidersHorizontal, Sparkles, Star, Truck, X, RotateCcw} from 'lucide-react';
import {Photo} from './Photo.jsx';
import Header, {money,Wordmark} from './Header.jsx';
import {Campaign} from './Campaign.jsx';
import {filterProducts} from './browse.mjs';
import {bounce, canMove, clearFlights, flyToCart, useResultsMotion} from './motion.js';

const order=['arc','91','halo','174','frame','93','moss','155','78','8','175','90','140','12','tick','45','101','88','type','10'];
const priority=id=>order.includes(id)?order.indexOf(id):order.length;
const initial={dept:'',query:'',collection:'',sort:'featured',min:'',max:'',rating:0,seller:''};
const collections={audio:'Audio',sneakers:'Sneakers',home:'Home'};
const cartKey='morrow.cart';
function readCart(){
  try{
    const data=JSON.parse(localStorage.getItem(cartKey));
    return Object.fromEntries(Object.entries(data).filter(([,n])=>Number.isSafeInteger(n)&&n>0));
  }catch{return {};}
}
const browse=(list,filters)=>filterProducts(list,{...filters,min:Number(filters.min),max:filters.max===''?Infinity:Number(filters.max)});

function Drawer({title,close,children}){
 const ref=useRef(null);
 useLayoutEffect(()=>{
   const dialog=ref.current;
   clearFlights();
   dialog.showModal();
   if(canMove())animate(dialog,{x:['100%','0%'],duration:410,ease:'outQuart'});
   return ()=>dialog.close();
 },[]);
 return <dialog className="drawer" ref={ref} aria-labelledby="panelTitle"
   onClick={e=>{if(e.target===ref.current&&e.clientX<e.currentTarget.getBoundingClientRect().left)close();}}
   onCancel={e=>{e.preventDefault();close();}}>
    <header><h2 id="panelTitle">{title}</h2><button className="round" aria-label="Close" onClick={close}><X/></button></header>
    <div className="drawerBody">{children}</div>
 </dialog>;
}

function Filters({filters,products,onApply}){
 const [draft,set]=useState(filters);
 const sellers=[...new Set(products.filter(p=>!draft.dept||draft.dept===p.dept).map(p=>p.seller))];
 const invalid=draft.max!=='' && Number(draft.max)<Number(draft.min);
 const size=browse(products,draft).length;
 return <form className="filterForm" onSubmit={e=>{e.preventDefault();if(!invalid)onApply(draft);}}>
  <fieldset><legend>Price range</legend><div className="range">
   {['min','max'].map(name=><label key={name}>{name==='min'?'Minimum':'Maximum'} (₹)
      <input type="number" min="0" step="1" inputMode="numeric" placeholder={name==='min'?'0':'Any'} value={draft[name]}
        onChange={e=>set({...draft,[name]:e.target.value})}/></label>)}
  </div>{invalid&&<p role="alert">Maximum must be at least the minimum.</p>}</fieldset>
  <fieldset><legend>Customer rating</legend>
   {[0,4,4.5].map(n=><label key={n} className="ratingOption">
     <input name="rating" type="radio" checked={draft.rating===n} onChange={()=>set({...draft,rating:n})}/>
     {n?n+' stars & up':'Any rating'}</label>)}
  </fieldset>
  <label>Seller<select value={draft.seller} onChange={e=>set({...draft,seller:e.target.value})}>
   <option value="">All sellers</option>{sellers.map(name=><option key={name}>{name}</option>)}
  </select></label>
  <div className="split"><button type="button" className="secondary" onClick={()=>set({...draft,min:'',max:'',rating:0,seller:''})}>Reset</button>
  <button className="primary grow" disabled={invalid}>Show {size} {size===1?'product':'products'}</button></div>
 </form>;
}

function Rating({p}){
 return <span className="rating"><Star size={13} fill="currentColor" strokeWidth={1.5}/>{p.rating.toFixed(1)}</span>;
}

function ProductGrid({list,show,heart,quickAdd,cart}){
 const ref=useResultsMotion(list.map(p=>p.id).join(','));
 return <div ref={ref} className="grid">{list.map(p=>
  <article key={p.id} className="product" data-sku={p.id}>
   <div className="imageArea"><button className="pic" aria-label={'View '+p.name} onClick={()=>show(p)}><Photo product={p}/></button>
    {heart(p)}
   </div>
   <div className="sellerRow"><small>{p.seller}</small><Rating p={p}/></div>
   <button className="productName" onClick={()=>show(p)}>{p.name}</button>
   <div className="priceRow"><strong>{money.format(p.price)}</strong>
     <button className={'quickAdd'+(cart[p.id]?' added':'')} aria-label={'Add '+p.name+' to cart'} onClick={e=>quickAdd(e,p)}>
       {cart[p.id]&&<span>{cart[p.id]}</span>}<Plus size={16}/></button>
   </div>
  </article>)}</div>;
}

function Totals({total,checkout}){
 const shipping=total>=3000?0:150;
 return <div className="totals">
   <p><Truck size={18}/>{shipping?'Add '+money.format(3000-total)+' more for free delivery.':'Your delivery is free.'}</p>
   <div><span>Subtotal</span><span>{money.format(total)}</span></div>
   <div><span>Delivery</span><span>{shipping?money.format(shipping):'Free'}</span></div>
   <div><strong>Total</strong><strong>{money.format(total+shipping)}</strong></div>
   <button className="primary full" onClick={checkout}>Simulate checkout <ArrowRight size={18}/></button>
   <small>Demo only. No payment or personal details required.</small>
 </div>;
}

function Cart({lines,cart,change,show,checkout}){
 if(!lines.length)return <div className="empty"><ShoppingBag size={36}/><h3>Your cart is empty</h3><p>Add something you like to get started.</p></div>;
 return <>{lines.map(p=><article className="line" key={p.id}>
    <Photo product={p}/><div className="grow"><button className="productName" onClick={()=>show(p)}>{p.name}</button>
      <div className="qty">
        <button aria-label={'Decrease quantity of '+p.name} onClick={()=>change(p,-1)}><Minus size={15}/></button>
        <span aria-live="polite">{cart[p.id]}</span>
        <button aria-label={'Increase quantity of '+p.name} onClick={()=>change(p,1)}><Plus size={15}/></button>
      </div>
    </div><div className="amount"><strong>{money.format(p.price*cart[p.id])}</strong>
      <button className="remove" aria-label={'Remove '+p.name+' from cart'} onClick={()=>change(p,-cart[p.id])}>Remove</button>
    </div>
  </article>)}
  <Totals total={lines.reduce((n,p)=>n+cart[p.id]*p.price,0)} checkout={checkout}/>
 </>;
}

function ResultsHeading({label,filters,total,onReset,onSort,onFilter}){
 const n=['min','max','seller','rating'].filter(k=>filters[k]!==initial[k]).length;
 return <>
  <div className="bar"><h2 aria-live="polite">{label||'Trending now'}{label&&<small> {total}</small>}</h2>
    <div className="tools">
     <button className="control" aria-label={'Filters'+(n?' '+n+' active':'')} onClick={onFilter}><SlidersHorizontal size={16}/><span>Filters</span>{n>0&&<b>{n}</b>}</button>
     <label className="sort control"><select aria-label="Sort products" value={filters.sort} onChange={e=>onSort(e.target.value)}>
       <option value="featured">Featured</option><option value="low">Price low to high</option>
       <option value="high">Price high to low</option><option value="rating">Highest rated</option>
      </select><ChevronDown size={15}/></label>
    </div>
  </div>
  {Boolean(label||n)&&<div className="summaryRow">
    {n>0&&[filters.min&&'From '+money.format(filters.min),filters.max&&'Up to '+money.format(filters.max),filters.seller,filters.rating?filters.rating+'+ stars':''].filter(Boolean).map(f=><span key={f}>{f}</span>)}
    <button onClick={onReset}><RotateCcw size={14}/>Clear filters</button>
  </div>}
 </>;
}

export default function Shop({products,onChat,onLab,saved,onSave,onRemove,view,onView,chatting}){
 const [filters,setFilters]=useState(initial);
 const [panel,setPanel]=useState(null);
 const [cart,setCart]=useState(readCart);
 const [toast,notify]=useState(null);
 const [limit,setLimit]=useState(15);
 const bag=useRef(null);
 useLayoutEffect(()=>clearFlights,[]);
 const detail=products.find(p=>p.id===view);
 const wishlist=products.filter(p=>saved.includes(p.id));
 const lines=products.filter(p=>Object.hasOwn(cart,p.id));
 const count=lines.reduce((n,p)=>n+cart[p.id],0);
 const ranked=[...products].sort((a,b)=>priority(a.id)-priority(b.id));
 const results=browse(ranked,filters);
 const label=filters.query?'“'+filters.query+'”':filters.dept||collections[filters.collection];
 const landing=!label&&['min','max','seller','rating','sort'].every(k=>filters[k]===initial[k]);
 useEffect(()=>{
   if(!toast)return;
   const timer=setTimeout(()=>notify(null),2800);
   return ()=>clearTimeout(timer);
 },[toast]);
 function visit(next={}){
   setFilters({...initial,...next});setLimit(15);window.scrollTo(0,0);
 }
 function open(next){onView(null);setPanel(next);notify(null);}
 function show(p){setPanel(null);onView(p.id);notify(null);}
 const close=()=>open(null);
 function updateCart(next){
   setCart(next);
   try{localStorage.setItem(cartKey,JSON.stringify(next));}catch{ /* Memory only when storage is disabled. */ }
 }
 function change(p,delta){
   const next={...cart,[p.id]:(cart[p.id]||0)+delta};
   if(next[p.id]<=0)delete next[p.id];
   updateCart(next);
 }
 function quickAdd(e,p){
   change(p,1);flyToCart(e.currentTarget,bag.current);notify({message:p.name+' added',target:'Cart'});
 }
 function heart(p,cls='heart'){
   const selected=saved.includes(p.id);
   return <button className={cls+(selected?' selected':'')} aria-pressed={selected}
    aria-label={(selected?'Remove from':'Add to')+' wishlist: '+p.name}
    onClick={e=>{bounce(e.currentTarget);(selected?onRemove:onSave)(p.id);
      if(!panel&&!detail&&!chatting)notify({message:selected?'Removed from wishlist':'Saved to wishlist',target:'Wishlist'});}}>
     <Heart size={19} fill={selected?'currentColor':'none'}/>
   </button>;
 }
 const buy=p=>{change(p,1);open('Cart');};
 const heading=detail?.name||panel;
 return <div className="shop">
  <Header {...{products,filters,show,onChat,onLab,count,bag,open}} onBrowse={visit} savedCount={wishlist.length}/>
  <main className="wrap">
   {landing&&<Campaign onShop={collection=>visit({collection})}/>}
   <ResultsHeading {...{label,filters}} total={results.length} onReset={()=>visit()} onSort={sort=>visit({...filters,sort})} onFilter={()=>open('Filters')}/>
   <ProductGrid list={results.slice(0,limit)} {...{show,heart,quickAdd,cart}}/>
   {limit<results.length&&<div className="more"><button className="secondary" onClick={()=>setLimit(limit+15)}>Show more products <Plus size={18}/></button>
     <small>{limit} of {results.length} products</small></div>}
   {!results.length&&<div className="empty"><h3>No matches this time</h3><p>Try a different keyword or a wider price range.</p>
     <button className="secondary" onClick={()=>visit()}>See all products</button></div>}
  </main>
  <footer className="wrap shopFoot"><button aria-label="Back to top" onClick={()=>window.scrollTo({top:0,behavior:canMove()?'smooth':'instant'})}><Wordmark/><ArrowUp size={17}/></button>
    <small>Demo marketplace · Sample prices and ratings · No real orders</small>
    <button onClick={onLab}>StreamCheck <ArrowRight size={17}/></button></footer>
  {toast&&<div className="toast" role="status"><Check size={18}/><span>{toast.message}</span><button onClick={()=>open(toast.target)}>View {toast.target.toLowerCase()}</button></div>}
  {heading&&<Drawer key={detail?.id||panel} title={heading} close={close}>
   {detail&&<>
    <div className="detailImage"><Photo product={detail}/>{heart(detail)}</div>
    <div className="sellerRow"><span>Sold by {detail.seller}</span><Rating p={detail}/></div>
    <h3>{money.format(detail.price)}</h3><p>{detail.description}</p>
    <p className="shipping"><Truck size={17}/>{detail.price>=3000?'Free delivery':'Free delivery on orders from ₹3,000'}</p>
    <div className="split"><button className="primary grow" onClick={()=>buy(detail)}><ShoppingBag size={18}/>Add to cart</button>
    <button className="secondary" onClick={()=>{close();onChat('Tell me about '+detail.name);}}><Sparkles size={18}/>Ask Mira</button></div>
   </>}
   {panel==='Filters'&&<Filters {...{filters,products}} onApply={next=>{visit(next);close();}}/>}
   {panel==='Wishlist'&&<>
     {!wishlist.length&&<div className="empty"><Heart size={36}/><h3>Your wishlist is empty</h3><p>Tap a heart to save a product.</p></div>}
     {wishlist.map(p=><article key={p.id} className="line">
       <Photo product={p}/><div className="grow"><button className="productName" onClick={()=>show(p)}>{p.name}</button><p>{money.format(p.price)}</p>
        <button className="secondary" onClick={()=>buy(p)}>Add to cart</button></div>{heart(p,'round')}
     </article>)}
   </>}
   {panel==='Cart'&&<Cart {...{lines,cart,change,show}} checkout={()=>{updateCart({});open('Demo checkout complete');}}/>}
   {panel==='Demo checkout complete'&&<div className="empty"><Check size={36}/><p>No order was placed and no payment was taken.</p></div>}
   {panel!=='Filters'&&<button className="keepShopping" onClick={close}>Continue shopping</button>}
  </Drawer>}
 </div>;
}
