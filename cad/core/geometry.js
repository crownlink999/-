// B-Rep: храним вершины и рёбра; грани выводятся из замкнутых плоских контуров. Всё в мм, Y вверх.
import * as THREE from "three";
const EPS=.5,V=a=>new THREE.Vector3(...a);
export const EMPTY_GEO=()=>({v:{},e:{},hidden:{},n:1});
export const pt=(g,id)=>V(g.v[id]);
function vertex(g,p){for(const id in g.v)if(pt(g,id).distanceTo(p)<EPS)return +id;const id=g.n++;g.v[id]=[p.x,p.y,p.z].map(c=>Math.round(c*1000)/1000);return id}
const link=(g,a,b,c)=>{if(a!==b&&!Object.values(g.e).some(e=>(e.a===a&&e.b===b)||(e.a===b&&e.b===a)))g.e[g.n++]={a,b,...(c&&{c})}};
/** отрезок с разрезанием в пересечениях и касаниях */
export function addSegment(g,p,q,curve){
  if(p.distanceTo(q)<EPS)return;
  const line=new THREE.Line3(p,q),len=p.distanceTo(q),cuts=[p,q];
  const inside=(x,l)=>l.closestPointToPoint(x,true,new THREE.Vector3()).distanceTo(x)<EPS;
  for(const id in g.v)if(inside(pt(g,id),line))cuts.push(pt(g,id));
  for(const[id,e]of Object.entries(g.e)){
    const a=pt(g,e.a),b=pt(g,e.b),l=new THREE.Line3(a,b),u=q.clone().sub(p),v=b.clone().sub(a),w=p.clone().sub(a);
    const uu=u.dot(u),uv=u.dot(v),vv=v.dot(v),den=uu*vv-uv*uv;let hit=null;
    if(den>1e-6*uu*vv){const s=(uv*v.dot(w)-vv*u.dot(w))/den;if(s>=-EPS/len&&s<=1+EPS/len){const x=p.clone().addScaledVector(u,s);if(inside(x,l))hit=x}}
    const onEdge=[p,q].filter(x=>inside(x,l));if(hit)onEdge.push(hit);if(hit)cuts.push(hit);
    const mid=onEdge.filter(x=>x.distanceTo(a)>EPS&&x.distanceTo(b)>EPS);
    for(const id2 of[p,q])if(!mid.includes(id2)&&inside(id2,l)&&id2.distanceTo(a)>EPS&&id2.distanceTo(b)>EPS)mid.push(id2);
    if(mid.length){delete g.e[id];mid.sort((x,y)=>x.distanceTo(a)-y.distanceTo(a));const ids=[e.a,...mid.map(x=>vertex(g,x)),e.b];for(let i=1;i<ids.length;i++)link(g,ids[i-1],ids[i],e.c)}
  }
  cuts.sort((x,y)=>x.distanceTo(p)-y.distanceTo(p));const ids=cuts.map(x=>vertex(g,x));
  for(let i=1;i<ids.length;i++)link(g,ids[i-1],ids[i],curve);
}
export function removeEdges(g,ids){const curves=new Set(ids.map(i=>g.e[i]?.c).filter(Boolean));
  for(const[id,e]of Object.entries(g.e))if(ids.includes(id)||curves.has(e.c))delete g.e[id];
  const used=new Set(Object.values(g.e).flatMap(e=>[e.a,e.b]));for(const id in g.v)if(!used.has(+id))delete g.v[id]}
const inPoly=(p,poly)=>{let r=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)r=!r}return r};
export function faces(g){
  const adj={};for(const e of Object.values(g.e)){(adj[e.a]??=[]).push(e.b);(adj[e.b]??=[]).push(e.a)}
  const planes=new Map();
  for(const v in adj){const p=pt(g,v),d=adj[v].map(w=>pt(g,w).sub(p).normalize());
    for(let i=0;i<d.length;i++)for(let j=i+1;j<d.length;j++){const n=d[i].clone().cross(d[j]);if(n.length()<1e-3)continue;n.normalize();
      const big=[n.x,n.y,n.z].reduce((m,c)=>Math.abs(c)>Math.abs(m)+1e-6?c:m,0);if(big<0)n.negate();
      const k=n.toArray().map(c=>Math.round(c*1000)+0).join()+"|"+Math.round(n.dot(p));planes.set(k,{n,d:n.dot(p)})}}
  const out=[];
  for(const{n,d}of planes.values()){
    const u=new THREE.Vector3(Math.abs(n.x)<.9?1:0,Math.abs(n.x)<.9?0:1,0).cross(n).normalize(),w=n.clone().cross(u);
    const P={},N={};for(const v in adj)if(Math.abs(n.dot(pt(g,v))-d)<EPS){P[v]=new THREE.Vector2(pt(g,v).dot(u),pt(g,v).dot(w))}
    for(const v in P)N[v]=adj[v].filter(x=>P[x]).map(String);
    for(let again=true;again;){again=false;for(const v in N)if(N[v].length<2){N[v].forEach(x=>N[x]=N[x].filter(y=>y!==v));delete N[v];again=true}}
    for(const v in N)N[v].sort((a,b)=>Math.atan2(P[a].y-P[v].y,P[a].x-P[v].x)-Math.atan2(P[b].y-P[v].y,P[b].x-P[v].x));
    const seen=new Set(),pos=[],neg=[];
    for(const a in N)for(const b of N[a]){if(seen.has(a+">"+b))continue;const loop=[];let x=a,y=b;
      while(!seen.has(x+">"+y)){seen.add(x+">"+y);loop.push(x);const l=N[y],z=l[(l.indexOf(x)-1+l.length)%l.length];x=y;y=z}
      const area=THREE.ShapeUtils.area(loop.map(i=>P[i]));if(area>1)pos.push({loop,area});else if(area<-1)neg.push({loop,area:-area})}
    const faceList=pos.map(f=>({...f,n,holes:[],key:[...f.loop].sort().join("-"),P}));
    for(const h of neg){const host=faceList.filter(f=>!h.loop.some(i=>f.loop.includes(i))&&inPoly(P[h.loop[0]],f.loop.map(i=>P[i]))).sort((a,b)=>a.area-b.area)[0];if(host){host.holes.push(h.loop);host.area-=h.area}}
    out.push(...faceList);
  }
  return out.filter(f=>!g.hidden[f.key]);
}
/** треугольники грани в мировых координатах */
export function triangles(g,f){const all=[f.loop,...f.holes].flat();
  return THREE.ShapeUtils.triangulateShape(f.loop.map(i=>f.P[i].clone()),f.holes.map(h=>h.map(i=>f.P[i].clone()))).flatMap(t=>t.map(i=>pt(g,all[i])))}
