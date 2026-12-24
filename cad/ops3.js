// Инструменты этапа 3: Вдавить/вытянуть, Сдвиг, Рулетка с направляющими
import * as THREE from "three";
import {addSegment,pt,faces} from "./core/geometry.js";
import {pushPull,offsetLoop} from "./core/solid.js";
import {infer,hitFace,ray,screen} from "./view/inference.js";
import {fmt} from "./core/units.js";
export const OPS=["pushPull","offset","tapeMeasure"];
export function makeOps({view,model,say,edit,draw,tip}){
  let s=null,lastD=0,lastT=0;
  const g=()=>model.data.geo,step=()=>model.data.settings.step,snap=v=>step()?Math.round(v/step())*step():v;
  const show=(p,text)=>{const q=screen(view,p);Object.assign(tip.style,{display:"block",left:q.x+"px",top:q.y+"px"});tip.textContent=text};
  const reset=()=>{s=null;tip.style.display="none";draw([])};
  const loopPts=(P,shift)=>[...P,P[0]].map(p=>p.clone().add(shift));
  function update(tool,e){
    if(tool==="tapeMeasure"){const i=infer(view,g(),e,{anchor:s?.a,step:step()});if(s){s.b=i.p;draw([s.a,s.b])}show(i.p,[i.label,s&&fmt(s.a.distanceTo(i.p))].filter(Boolean).join(" · ")||"Точка");return i}
    if(!s)return;
    if(tool==="pushPull"){const r=ray(view,e),w=s.p.clone().sub(r.origin),b=s.f.n.dot(r.direction),den=1-b*b;if(den<.02)return;s.d=snap((b*r.direction.dot(w)-s.f.n.dot(w))/den);
      const m=s.f.n.clone().multiplyScalar(s.d),P=s.f.loop.map(i=>pt(g(),i)),lines=loopPts(P,m);P.forEach((p,i)=>lines.push(p.clone().add(m),p,p.clone().add(m),(P[i+1]??P[0]).clone().add(m)));draw(lines);show(s.p.clone().add(m),fmt(Math.abs(s.d)))}
    else{const q=ray(view,e).intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(s.f.n,s.p),new THREE.Vector3());if(!q)return;
      const P=s.f.loop.map(i=>pt(g(),i));let best=1e9;P.forEach((p,i)=>best=Math.min(best,new THREE.Line3(p,P[(i+1)%P.length]).closestPointToPoint(q,true,new THREE.Vector3()).distanceTo(q)));
      const u=P[1].clone().sub(P[0]).normalize(),v=s.f.n.clone().cross(u),to=x=>[x.dot(u),x.dot(v)],[x,y]=to(q);let inside=false;P.map(to).forEach(([ax,ay],i,a)=>{const[bx,by]=a[(i+1)%a.length];if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside});
      s.d=snap(best)*(inside?1:-1);draw(loopPts(offsetLoop(g(),s.f,s.d),new THREE.Vector3()));show(q,fmt(Math.abs(s.d)))}
  }
  function commit(tool,copy){
    const{f,d}=s;if(Math.abs(d)<.5)return;
    if(tool==="pushPull"){lastD=d;edit("Вытянуть",x=>pushPull(x,f,d,copy))}
    else edit("Сдвиг",x=>{const Q=offsetLoop(x,f,d),curved=Object.values(x.e).some(e=>e.c&&f.loop.includes(String(e.a))&&f.loop.includes(String(e.b))),c=curved?x.n++:undefined;Q.forEach((q,i)=>addSegment(x,q,Q[(i+1)%Q.length],c))});
    reset();say("Готово.");
  }
  function guide(){const{a,b,dir,only}=s,len=a.distanceTo(b);if(len<1)return;
    if(!only)edit("Направляющая",x=>{(x.guides??=[]).push(dir?{p:b.toArray(),d:dir.toArray()}:{p:b.toArray()})});
    reset();say(`Расстояние: ${fmt(len)}.${only?"":" Направляющая поставлена."}`)}
  return{reset,get busy(){return!!s},
    hover:update,
    click(tool,e){
      if(tool==="tapeMeasure"){const i=update(tool,e);if(!s){const ed=i.type==="edge"||i.type==="mid"?Object.values(g().e).find(x=>new THREE.Line3(pt(g(),x.a),pt(g(),x.b)).closestPointToPoint(i.p,true,new THREE.Vector3()).distanceTo(i.p)<1):null;
          s={a:i.p.clone(),b:i.p.clone(),dir:ed&&pt(g(),ed.b).sub(pt(g(),ed.a)).normalize(),only:e.ctrlKey||e.metaKey};say("Вторая точка или расстояние + Enter. Ctrl при первом клике: только измерить.")}else guide();return}
      const now=performance.now(),dbl=now-lastT<400;lastT=now;
      if(s){update(tool,e);if(tool==="pushPull"&&dbl&&lastD&&Math.abs(s.d)<20)s.d=lastD;return commit(tool,s.copy||e.ctrlKey)}
      const h=hitFace(view,g(),e);if(!h){say("Щёлкните по грани.");return}
      s={f:h.f,p:h.p,d:0,copy:e.ctrlKey||e.metaKey};say(tool==="pushPull"?"Тяните и щёлкните, или толщина (16) + Enter. Двойной клик повторяет.":"Отведите контур и щёлкните, или расстояние + Enter.")},
    value(tool,n){if(!s||!Number.isFinite(n[0]))return false;
      if(tool==="tapeMeasure"){const d=s.b.clone().sub(s.a);if(!d.length())return false;s.b=s.a.clone().add(d.setLength(n[0]));guide()}
      else{s.d=Math.sign(s.d||1)*n[0];commit(tool,s.copy)}return true}};
}
