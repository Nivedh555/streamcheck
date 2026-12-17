import React, {useLayoutEffect, useRef, useState} from 'react';
import {Activity, ArrowRight, ArrowUpRight, Heart, LayoutGrid, Minus, Plus, Search, ShoppingBag, Sparkles, X} from 'lucide-react';
import {Photo} from './Photo.jsx';

const departments = ['All departments', 'Electronics', 'Fashion', 'Home', 'Beauty', 'Sports', 'Groceries'];
const picks = ['arc', '90', 'halo', '93', '78', '103', '88', '8', '175', '140'];
const rank = id => {
  const index = picks.indexOf(String(id));
  return index < 0 ? picks.length : index;
};
const money = new Intl.NumberFormat('en-IN', {style: 'currency', currency: 'INR', minimumFractionDigits: 0});
const cartKey = 'morrow.cart';

function readCart() {
  try {
    const data = JSON.parse(localStorage.getItem(cartKey));
    return Object.fromEntries(Object.entries(data).filter(([, n]) => Number.isSafeInteger(n) && n > 0));
  } catch { return {}; }
}

function Sheet({title, close, children}) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog className="sheet" ref={ref} aria-labelledby="sheet-title"
    onCancel={event => { event.preventDefault(); close(); }}>
    <header><h2 id="sheet-title">{title}</h2><button className="icon" aria-label="Close" onClick={close}><X/></button></header>
    {children}
  </dialog>;
}

export default function Shop({products,onChat,onLab,saved,onSave,onRemove,view,onView}) {
  const [dept, setDept] = useState(departments[0]);
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('featured');
  const [panel, setPanel] = useState(null);
  const [cart, setCart] = useState(readCart);
  const arc = products.find(p => p.id === 'arc');
  const detail = products.find(p => String(p.id) === String(view));
  const wishlist = products.filter(p => saved.includes(String(p.id)));
  const lines = products.filter(p => Object.hasOwn(cart, p.id));
  const count = lines.reduce((n,p) => n + cart[p.id], 0);
  const total = lines.reduce((n,p) => n + cart[p.id] * p.price, 0);
  const all = dept === departments[0];
  const words = query.toLowerCase().split(/\s+/);
  const results = products.filter(p => {
    if (!all && p.dept !== dept) return false;
    const text = [p.name,p.brand,p.seller,p.dept,p.description].join(' ').toLowerCase();
    return words.every(word => text.includes(word));
  });
  results.sort({
    featured: (a,b) => rank(a.id) - rank(b.id),
    low: (a,b) => a.price - b.price,
    high: (a,b) => b.price - a.price,
    rating: (a,b) => (b.rating || 0) - (a.rating || 0),
  }[sort]);

  function reset() {
    setDept(departments[0]); setInput(''); setQuery(''); setSort('featured');
  }
  function open(next) {
    if (view != null) onView(null);
    setPanel(next);
  }
  function show(p) {
    setPanel(null);
    onView(p.id);
  }
  function updateCart(next) {
    setCart(next);
    try { localStorage.setItem(cartKey, JSON.stringify(next)); } catch { /* Keep in memory when storage is disabled. */ }
  }
  function change(p, delta) {
    const next = {...cart, [p.id]: (cart[p.id] || 0) + delta};
    if (next[p.id] <= 0) delete next[p.id];
    updateCart(next);
  }
  function heart(p, className = 'heart') {
    const selected = saved.includes(String(p.id));
    return <button className={className + (selected ? ' selected' : '')} aria-pressed={selected}
      aria-label={`${selected ? 'Remove from' : 'Add to'} wishlist: ${p.name}`}
      onClick={() => (selected ? onRemove : onSave)(String(p.id))}>
      <Heart fill={selected ? 'currentColor' : 'none'}/>
    </button>;
  }
  const ask = () => onChat('');
  const close = () => open(null);
  const browsing = all && !query;
  return <div className="shop">
    <header className="mast"><div className="wrap headrow">
      <button className="brand" onClick={reset}><ShoppingBag fill="#4f46e5" color="white"/>Morrow</button>
      <form className="search" role="search" onSubmit={e => { e.preventDefault(); setQuery(input.trim()); }}>
        <Search/><input type="search" aria-label="Search products" placeholder="Search products, brands and more" value={input}
          onChange={e => { setInput(e.target.value); if (!e.target.value) setQuery(''); }}/>
        <button type="submit" aria-label="Search"><ArrowRight/></button>
      </form>
      <button className="ask" onClick={ask}><Sparkles/>Ask Mira</button>
      <button className="icon" aria-label={`Wishlist, ${wishlist.length} items`} onClick={() => open('Wishlist')}><Heart/>{wishlist.length > 0 && <sup>{wishlist.length}</sup>}</button>
      <button className="icon" aria-label={`Cart, ${count} items`} onClick={() => open('Cart')}><ShoppingBag/><sup aria-live="polite">{count}</sup></button>
    </div></header>
    <nav className="wrap depts" aria-label="Departments">
      {departments.map((d,i) => <button key={d} className={dept === d ? 'active' : ''} aria-pressed={dept === d}
        onClick={() => setDept(d)}>{i === 0 && <LayoutGrid/>}{d}</button>)}
      <button className="labLink" onClick={onLab}><Activity/>StreamCheck</button>
    </nav>
    <main className="wrap">
      {browsing && sort === 'featured' && arc && <section className="hero">
        <div className="heroCopy"><span className="eyebrow">Sound collection</span>
          <h1>Sound, turned up.</h1><p>Meet Arc. Hear every detail of your favourite tracks.</p>
          <button className="primary" onClick={() => show(arc)}>Shop headphones <ArrowUpRight/></button>
        </div><div className="heroArt"><Photo product={arc}/></div>
      </section>}
      <div className="bar"><h2 aria-live="polite">{browsing ? 'Today’s picks' : `${all ? '' : dept}${query ? ` “${query}”` : ''} (${results.length})`}</h2>
        <select aria-label="Sort products" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="featured">Featured</option><option value="low">Price: low to high</option>
          <option value="high">Price: high to low</option><option value="rating">Highest rated</option>
        </select>
      </div>
      <div className="grid">{results.map(p => <article className="product" key={p.id}>
        <button className="pic" aria-label={`View ${p.name}`} onClick={() => show(p)}><Photo product={p}/></button>
        {heart(p)}
        <small className="seller">{p.seller || p.brand}</small>
        <button className="title" onClick={() => show(p)}>{p.name}</button>
        <div className="pfoot"><strong>{money.format(p.price)}</strong>
          <button className="add" aria-label={`Add ${p.name} to cart`} onClick={() => change(p,1)}><Plus/></button>
        </div>
      </article>)}</div>
      {!results.length && <section><p>No products found.</p><button className="secondary" onClick={reset}>Clear filters</button></section>}
    </main>
    <footer className="wrap shopFoot">Morrow · Demo marketplace · Sample prices and ratings · No real orders</footer>
    <button className="floatAsk" onClick={ask}><Sparkles/>Ask Mira</button>
    {detail ? <Sheet key={detail.id} title={detail.name} close={close}>
      <Photo product={detail}/>
      <small className="seller">{[detail.brand, detail.seller, detail.rating && `${detail.rating}/5`].filter(Boolean).join(' · ')}</small>
      <p>{detail.description}</p><p><strong>{money.format(detail.price)}</strong></p>
      <button className="primary" onClick={() => { change(detail,1); open('Cart'); }}><ShoppingBag/>Add to cart</button>
      {heart(detail,'secondary')}
      <button className="secondary" onClick={() => { close(); onChat('Tell me about ' + detail.name); }}><Sparkles/>Ask Mira</button>
    </Sheet> : panel && <Sheet key={panel} title={panel} close={close}>
      {panel === 'Wishlist' && <>
        {!wishlist.length && <p>Your wishlist is empty. Tap a heart to save a product.</p>}
        {wishlist.map(p => <article className="line" key={p.id}>
          <Photo product={p}/><div><button className="title" onClick={() => show(p)}>{p.name}</button><p>{money.format(p.price)}</p></div>
          {heart(p,'icon')}
          <button className="secondary" onClick={() => { change(p,1); open('Cart'); }}>Add to cart</button>
        </article>)}
      </>}
      {panel === 'Cart' && <>
        {!count && <p>Your cart is empty.</p>}
        {lines.map(p => <article className="line" key={p.id}>
          <Photo product={p}/><div><button className="title" onClick={() => show(p)}>{p.name}</button>
            <div className="qty">
              <button aria-label={`Decrease quantity of ${p.name}`} onClick={() => change(p,-1)}><Minus/></button>
              <span aria-live="polite">{cart[p.id]}</span>
              <button aria-label={`Increase quantity of ${p.name}`} onClick={() => change(p,1)}><Plus/></button>
            </div>
          </div><strong>{money.format(p.price * cart[p.id])}</strong>
          <button className="icon" aria-label={`Remove ${p.name} from cart`} onClick={() => change(p,-cart[p.id])}><X/></button>
        </article>)}
        {count > 0 && <>
          <p>Items <strong>{money.format(total)}</strong> · Delivery {total>=3000?'free':'₹150'}</p>
          <p>Total <strong>{money.format(total+(total>=3000?0:150))}</strong></p>
          <p>Simulation only. No payment or personal details required.</p>
          <button className="primary" onClick={() => { updateCart({}); open('Demo checkout complete'); }}>Simulate checkout</button>
        </>}
      </>}
      {panel === 'Demo checkout complete' && <p>No order was placed and no payment was taken.</p>}
      <button className="secondary" onClick={close}>Continue shopping</button>
    </Sheet>}
  </div>;
}
