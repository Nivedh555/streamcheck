import React,{useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {animate,stagger} from 'animejs';
import Shop from './Shop.jsx';
import Lab from './Lab.jsx';
import Chat from './Chat.jsx';
import './style.css';

function remember(){
  try{const list=JSON.parse(localStorage.getItem('morrow.saved'));if(Array.isArray(list))return list;}
  catch{ /* Session-only storage when unavailable. */ }
  return [];
}
function App(){
 const [lab,setLab]=useState(location.hash==='#lab');
 const [chat,setChat]=useState(location.hash==='#demo'?'demo':null);
 const [view,setView]=useState(null);
 const [saved,setSaved]=useState(remember);
 const [products,setProducts]=useState([]);
 const [error,setError]=useState('');
 useEffect(()=>{
   fetch('/api/products').then(r=>r.json()).then(setProducts).catch(()=>setError('Catalog unavailable. Refresh to retry.'));
   function navigate(){
     setLab(location.hash==='#lab');
     setChat(location.hash==='#demo'?'demo':null);
     setView(null);window.scrollTo(0,0);
   }
   window.addEventListener('hashchange',navigate);
   return ()=>window.removeEventListener('hashchange',navigate);
 },[]);
 useEffect(()=>{ try{localStorage.setItem('morrow.saved',JSON.stringify(saved));}catch{ /* In memory only. */ } },[saved]);
 useEffect(()=>{
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  if(!lab&&products.length)animate('.heroCopy > *, .heroArt, .product:nth-child(-n+5)',{opacity:[0,1],translateY:[10,0],duration:420,delay:stagger(40),ease:'outCubic'});
 },[lab,products]);
 const save=id=>setSaved(old=>Array.from(new Set([...old,id])));
 const report=()=>{location.hash='lab';};
 if(lab)return <Lab onTry={()=>{location.hash='demo';}} onBack={()=>{location.hash='shop';}}/>;
 if(!products.length)return <p role="status">{error||'Loading Morrow…'}</p>;
 return <>
 <Shop {...{products,saved,view}} onView={setView} onSave={save} onRemove={id=>setSaved(old=>old.filter(x=>x!==id))}
 onChat={setChat} onLab={report}/>
 {chat!==null && <Chat key={chat} initial={chat} products={products} onSave={save} close={()=>{setChat(null);if(location.hash==='#demo')history.replaceState(null,'','#shop');}}
 onProduct={setView} onLab={report}/>}
 </>;
}
createRoot(document.getElementById('root')).render(<App/>);
