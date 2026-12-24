// 2D-редактор контура плоской детали (аналог TSHAPEEDFORM)
import {faces,pt,addSegment,removeEdges} from "./core/geometry.js";
import * as THREE from "three";
export function openShape({model,selection,say,edit}){
  const g=model.data.geo,f=faces(g).find(f=>selection.has("f:"+f.key));
  if(!f){say("Сначала инструментом «Выбрать» щёлкните по плоской грани.");return}
  const W=f.loop.map(i=>pt(g,i)),ids=f.loop.map(Number);
  const loopEdges=Object.entries(g.e).filter(([,e])=>ids.includes(e.a)&&ids.includes(e.b));
  if(Object.values(g.e).some(e=>ids.includes(e.a)!==ids.includes(e.b))){say("Контур меняют у плоской детали, до вытягивания.");return}
  const u=Math.abs(f.n.x)>.9?new THREE.Vector3(0,0,1):new THREE.Vector3(1,0,0);u.addScaledVector(f.n,-u.dot(f.n)).normalize();
  const v=Math.abs(f.n.y)>.9?new THREE.Vector3(0,0,-1):new THREE.Vector3(0,1,0);v.addScaledVector(f.n,-v.dot(f.n)).addScaledVector(u,-v.dot(u)).normalize();
  const O=W[0],pts=W.map(p=>{const d=p.clone().sub(O);return[d.dot(u),d.dot(v)]});
  const box=document.createElement("div");box.style.cssText="position:fixed;inset:0;z-index:60;background:var(--bg,#fff);color:inherit;display:flex;flex-direction:column;gap:6px;padding:8px";
  box.innerHTML=`<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><b>2D-контур</b><button data-k="add">+ точка</button><button data-k="del">Удалить точку</button><label>X <input data-k="x" type="number" style="width:80px"></label><label>Y <input data-k="y" type="number" style="width:80px"></label><label>Дуга, мм <input data-k="arc" type="number" style="width:70px" value="50"></label><button data-k="bulge">Скруглить сторону</button><button data-k="ok">Применить</button><button data-k="no">Отмена</button></div><canvas style="flex:1;min-height:0;width:100%;touch-action:none;background:#fff;border:1px solid #bbb"></canvas><small>Тяните точку. Сторона после выбранной точки выделена: «+ точка» делит её, дуга с плюсом выгнутая, с минусом вогнутая.</small>`;
  document.body.appendChild(box);
  const c=box.querySelector("canvas"),x=c.getContext("2d"),q=k=>box.querySelector(`[data-k=${k}]`);let sel=0,k=1,ox=0,oy=0,down=false;
  const S=([a,b])=>[ox+a*k,oy-b*k];
  function fit(){c.width=c.clientWidth;c.height=c.clientHeight;const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),a=Math.min(...xs),b=Math.max(...xs),m=Math.min(...ys),n=Math.max(...ys);k=Math.min((c.width-90)/(b-a||1),(c.height-90)/(n-m||1));ox=c.width/2-(a+b)/2*k;oy=c.height/2+(m+n)/2*k;paint()}
  function paint(){x.clearRect(0,0,c.width,c.height);x.font="12px sans-serif";x.textAlign="center";
    pts.forEach((p,i)=>{const a=S(p),b=S(pts[(i+1)%pts.length]),l=Math.hypot(pts[(i+1)%pts.length][0]-p[0],pts[(i+1)%pts.length][1]-p[1]);x.beginPath();x.moveTo(...a);x.lineTo(...b);x.strokeStyle=i===sel?"#1457ff":"#222";x.lineWidth=i===sel?3:1.5;x.stroke();if(l*k>36){x.fillStyle="#c0201a";x.fillText(Math.round(l),(a[0]+b[0])/2,(a[1]+b[1])/2-4)}});
    pts.forEach((p,i)=>{x.fillStyle=i===sel?"#1457ff":"#1fa33a";x.fillRect(S(p)[0]-4,S(p)[1]-4,8,8)});
    if(document.activeElement!==q("x"))q("x").value=Math.round(pts[sel][0]);if(document.activeElement!==q("y"))q("y").value=Math.round(pts[sel][1])}
  const at=e=>{const r=c.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
  c.onpointerdown=e=>{const m=at(e),i=pts.findIndex(p=>Math.hypot(S(p)[0]-m[0],S(p)[1]-m[1])<16);if(i>=0){sel=i;down=true;c.setPointerCapture(e.pointerId);paint()}};
  c.onpointermove=e=>{if(!down)return;const m=at(e),st=model.data.settings.step||1;pts[sel]=[Math.round((m[0]-ox)/k/st)*st,Math.round((oy-m[1])/k/st)*st];paint()};
  c.onpointerup=c.onpointercancel=()=>down=false;
  box.oninput=e=>{const i={x:0,y:1}[e.target.dataset.k];if(i!==undefined){pts[sel][i]=+e.target.value;paint()}};
  box.onclick=e=>{const t=e.target.dataset.k,a=pts[sel],b=pts[(sel+1)%pts.length];
    if(t==="add"){pts.splice(sel+1,0,[(a[0]+b[0])/2,(a[1]+b[1])/2]);sel++;paint()}
    if(t==="del"&&pts.length>3){pts.splice(sel,1);sel%=pts.length;paint()}
    if(t==="bulge"){const h=+q("arc").value,dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(!h||!l)return;
      // контур идёт против часовой стрелки, нормаль наружу — вправо от направления стороны
      pts.splice(sel+1,0,...Array.from({length:11},(_,i)=>{const s=(i+1)/12,o=4*h*s*(1-s)/l;return[a[0]+dx*s+dy*o,a[1]+dy*s-dx*o]}));paint()}
    if(t==="no")close();
    if(t==="ok"){edit("2D-контур",y=>{removeEdges(y,loopEdges.map(([id])=>id));const P=pts.map(([a,b])=>O.clone().addScaledVector(u,a).addScaledVector(v,b));P.forEach((p,i)=>addSegment(y,p,P[(i+1)%P.length]))});selection.clear();close();say("Контур изменён.")}};
  const close=()=>{box.remove();removeEventListener("resize",fit);removeEventListener("keydown",stop,true)};
  const stop=e=>{e.stopPropagation();if(e.key==="Escape")close()};addEventListener("keydown",stop,true);addEventListener("resize",fit);fit();
}
