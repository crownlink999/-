// Этап 3: вытягивание грани и смещение контура
import * as THREE from "three";
import {addSegment,pt} from "./geometry.js";
const find=(g,p)=>{for(const id in g.v)if(pt(g,id).distanceTo(p)<.5)return +id};
const edgeOf=(g,a,b)=>Object.values(g.e).find(e=>(e.a==a&&e.b==b)||(e.a==b&&e.b==a));
/** d со знаком вдоль f.n; copy (Ctrl) всегда создаёт новую грань */
export function pushPull(g,f,d,copy){
  if(Math.abs(d)<.5)return;
  const loops=[f.loop,...f.holes],ids=loops.flat().map(Number),move=f.n.clone().multiplyScalar(d);
  const around=id=>Object.values(g.e).filter(e=>e.a===id||e.b===id).map(e=>e.a===id?e.b:e.a);
  const along=(a,b)=>Math.abs(pt(g,b).sub(pt(g,a)).normalize().dot(f.n))>.999;
  // уже объём: у каждой вершины есть боковое ребро и нет соседей в плоскости грани, тогда просто двигаем
  if(!copy&&ids.every(i=>around(i).some(j=>along(i,j))&&around(i).every(j=>ids.includes(j)||along(i,j)))){
    for(const i of ids)g.v[i]=pt(g,i).add(move).toArray();
    const same={};for(const i of ids){const j=Object.keys(g.v).map(Number).find(j=>j!==i&&!ids.includes(j)&&pt(g,j).distanceTo(pt(g,i))<.5);if(j)same[i]=j}
    for(const e of Object.values(g.e)){e.a=same[e.a]??e.a;e.b=same[e.b]??e.b}
    const seen=new Set();for(const[k,e]of Object.entries(g.e)){const key=Math.min(e.a,e.b)+"-"+Math.max(e.a,e.b);if(e.a===e.b||seen.has(key))delete g.e[k];else seen.add(key)}
    for(const i in same)delete g.v[i];return}
  loops.forEach((loop,li)=>{const P=loop.map(i=>pt(g,i)),Q=P.map(p=>p.clone().add(move)),curve=loop.map((a,i)=>edgeOf(g,a,loop[(i+1)%loop.length])?.c),nc=curve[0]?g.n++:undefined;
    P.forEach((p,i)=>{addSegment(g,p,Q[i]);if(curve[i]){const e=edgeOf(g,find(g,p),find(g,Q[i]));if(e)e.soft=1}});
    Q.forEach((q,i)=>addSegment(g,q,Q[(i+1)%Q.length],curve[i]?nc:undefined));
    if(li)g.hidden[Q.map(q=>String(find(g,q))).sort().join("-")]=1});
}
/** d>0 внутрь контура */
export function offsetLoop(g,f,d){
  const P=f.loop.map(i=>pt(g,i)),m=P.map((p,i)=>f.n.clone().cross(P[(i+1)%P.length].clone().sub(p)).normalize());
  return P.map((p,i)=>{const a=m[(i+P.length-1)%P.length],b=m[i];return p.clone().add(a.clone().add(b).multiplyScalar(d/Math.max(.05,1+a.dot(b))))});
}
