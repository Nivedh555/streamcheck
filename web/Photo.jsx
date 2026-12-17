import React from 'react';
const ids=['arc','halo','type','moss','frame','tick'];
export function Photo({product:p}){
 const at=ids.indexOf(p.id);
 if(at<0)return <div className="photo"><img loading="lazy" alt={p.name} src={p.thumbnail}/></div>;
 return <div className="photo tile" role="img" aria-label={p.name}
 style={{backgroundPosition:(at%3)*50+'% '+Math.floor(at/3)*100+'%'}}/>;
}
