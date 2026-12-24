// Инструменты этапа 2: выбор, линия, прямоугольник, круг, ластик
import * as THREE from "three";
import {addSegment,removeEdges,faces,pt} from "./core/geometry.js";
import {openShape} from "./shape2d.js";
import {infer,screen,hitEdge,hitFace,hitGuide,AXIS,COLOR} from "./view/inference.js";
import {fmt} from "./core/units.js";
import {makeParts,PARTS} from "./parts.js";
import {makeOps,OPS} from "./ops3.js";
const MARK={end:["#1fa33a","50%",0],mid:["#19b7d4","50%",0],edge:["#d32f2f","0",0],face:["#1e63d0","0",45]};
export function makeTools({view,model,stack,selection,say,refresh}){
  const host=view.host,mark=document.createElement("div"),tip=document.createElement("div");
  mark.style.cssText="position:absolute;width:9px;height:9px;margin:-5px;pointer-events:none;border:1px solid #fff;display:none";
  tip.style.cssText="position:absolute;margin:12px;padding:1px 5px;background:#fffd;color:#111;border:1px solid #999;border-radius:4px;font-size:11px;pointer-events:none;display:none;white-space:nowrap";
  host.append(mark,tip);
  const preview=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0x111111,depthTest:false}));preview.renderOrder=9;preview.frustumCulled=false;view.scene.add(preview);
  let ops,parts,tool="select",anchor=null,cur=null,lock=null,normal=null,last=null;
  const g=()=>model.data.geo,step=()=>model.data.settings.step;
  const edit=(label,fn)=>{const before=g(),after=structuredClone(before);fn(after);const set=x=>{model.data.geo=x;model.emit()};stack.run({label,do:()=>set(after),undo:()=>set(before)})};
  const draw=pts=>{preview.geometry.dispose();preview.geometry=new THREE.BufferGeometry().setFromPoints(pts);view.render()};
  function reset(){parts?.reset();ops?.reset();anchor=cur=normal=lock=null;mark.style.display=tip.style.display="none";preview.material.color.set(0x111111);draw([])}
  // оси прямоугольника и круга по нормали плоскости
  const uv=n=>Math.abs(n.y)>.9?[AXIS.x,AXIS.z]:Math.abs(n.z)>.9?[AXIS.x,AXIS.y]:Math.abs(n.x)>.9?[AXIS.z,AXIS.y]:(u=>[u,n.clone().cross(u).normalize()])(AXIS.y.clone().cross(n).normalize());
  const rect=(a,du,dv)=>{const[u,v]=uv(normal);return[a,a.clone().addScaledVector(u,du),a.clone().addScaledVector(u,du).addScaledVector(v,dv),a.clone().addScaledVector(v,dv),a]};
  const circle=(c,r)=>{const[u,v]=uv(normal);return Array.from({length:25},(_,i)=>{const t=i%24/24*Math.PI*2;return c.clone().addScaledVector(u,Math.cos(t)*r).addScaledVector(v,Math.sin(t)*r)})};
  const size=()=>{const[u,v]=uv(normal),d=cur.clone().sub(anchor);return[d.dot(u),d.dot(v)]};
  const shape=()=>tool==="line"?[anchor,cur]:tool==="rectangle"?rect(anchor,...size()):circle(anchor,anchor.distanceTo(cur));
  ops=makeOps({view,model,say,edit:(l,f)=>edit(l,f),draw,tip});
  parts=makeParts({view,model,stack,selection,say,draw,tip,editGeo:edit});
  function hover(e){
    if(PARTS.includes(tool))return parts.hover(tool,e);
    if(OPS.includes(tool))return ops.hover(tool,e);
    if(!["line","rectangle","circle"].includes(tool))return;
    const i=infer(view,g(),e,{anchor,lock:tool==="line"?lock:null,step:step()});last=i;cur=i.p;
    if(anchor&&tool!=="line"){const d=cur.clone().sub(anchor);cur=cur.clone().addScaledVector(normal,-d.dot(normal))}
    const s=screen(view,cur),m=MARK[i.type];
    if(m){Object.assign(mark.style,{display:"block",left:s.x+"px",top:s.y+"px",background:m[0],borderRadius:m[1],transform:`rotate(${m[2]}deg)`})}else mark.style.display="none";
    const len=!anchor?"":tool==="rectangle"?size().map(v=>Math.round(Math.abs(v))).join(" × "):fmt(anchor.distanceTo(cur));
    const text=[i.label,len].filter(Boolean).join(" · ");Object.assign(tip.style,{display:text?"block":"none",left:s.x+"px",top:s.y+"px"});tip.textContent=text;
    if(anchor){preview.material.color.set(i.axis?COLOR[i.axis]:"#111111");draw(shape())}
  }
  function finish(pts,label,curve){const n=faces(g()).length;edit(label,x=>{const c=curve?x.n++:undefined;for(let i=1;i<pts.length;i++)addSegment(x,pts[i-1],pts[i],c)});return faces(g()).length>n}
  function commit(){
    if(anchor.distanceTo(cur)<1)return;
    if(tool==="line"){const end=cur.clone(),closed=finish([anchor,end],"Линия");reset();if(!closed)anchor=end;say(closed?"Контур замкнут: создана грань.":"Следующая точка или длина + Enter. Esc: закончить.")}
    else{if(tool==="rectangle"&&size().some(v=>Math.abs(v)<1))return;finish(shape(),tool==="circle"?"Круг":"Прямоугольник",tool==="circle");reset();say("Готово.")}
  }
  function click(e){
    if(PARTS.includes(tool))return parts.click(tool,e);
    if(OPS.includes(tool))return ops.click(tool,e);
    if(tool==="eraser")return erase(e);
    if(tool==="select")return pick(e);
    hover(e);
    if(!anchor){anchor=cur.clone();const f=hitFace(view,g(),e);normal=(f?.f.n??last.normal??AXIS.y).clone();say(tool==="circle"?"Укажите радиус или введите его.":tool==="rectangle"?"Второй угол или размеры, например 800,520.":"Следующая точка или длина + Enter. Стрелки: → X, ← Y, ↑ Z.")}
    else commit();
  }
  function pick(e){
    const ed=hitEdge(view,g(),e,e.pointerType==="touch"?18:8),f=!ed&&hitFace(view,g(),e),block=!ed&&!f?view.pick(e):null;
    const id=ed?"e:"+ed.id:f?"f:"+f.f.key:block;
    if(!(e.shiftKey||e.ctrlKey))selection.clear();
    if(id!==null){const grp=model.block(id)?.group,ids=grp&&!selection.has(id)?model.data.blocks.filter(b=>b.group===grp).map(b=>b.id):[id],off=selection.has(id);ids.forEach(i=>off?selection.delete(i):selection.add(i))}
    refresh();
  }
  function erase(e){const ed=hitEdge(view,g(),e,e.pointerType==="touch"?18:8);const gi=hitGuide(view,g(),e,e.pointerType==="touch"?18:8);if(ed)edit("Ластик",x=>removeEdges(x,[ed.id]));else if(gi!==null)edit("Ластик",x=>x.guides.splice(gi,1));else{const id=view.pick(e);if(id!==null)stack.run(model.removeBlocks([id]))}}
  function remove(){const ids=[...selection],edges=ids.filter(i=>String(i).startsWith("e:")).map(i=>i.slice(2)),fs=ids.filter(i=>String(i).startsWith("f:")).map(i=>i.slice(2)),blocks=ids.filter(i=>typeof i==="number");
    stack.transaction("Удалить",()=>{if(edges.length||fs.length)edit("Удалить",x=>{fs.forEach(k=>x.hidden[k]=1);removeEdges(x,edges)});if(blocks.length)stack.run(model.removeBlocks(blocks))});selection.clear();refresh()}
  /** числа из поля «Измерения» */
  function value(n){
    if(PARTS.includes(tool))return parts.value(tool,n);
    if(OPS.includes(tool))return ops.value(tool,n);
    if(!anchor||!cur||!n.every(Number.isFinite))return false;
    if(tool==="line"){const d=cur.clone().sub(anchor);if(!d.length())return false;cur=anchor.clone().add(d.setLength(n[0]))}
    else if(tool==="rectangle"){const[du,dv]=size(),[u,v]=uv(normal);cur=anchor.clone().addScaledVector(u,n[0]*(du<0?-1:1)).addScaledVector(v,(n[1]??n[0])*(dv<0?-1:1))}
    else cur=anchor.clone().addScaledVector(uv(normal)[0],Math.abs(n[0]));
    commit();return true;
  }
  return{hover,click,erase,remove,value,reset,array:r=>tool==="move"&&parts.array(r),get busy(){return!!anchor||ops.busy||parts.busy},shape(){openShape({model,selection,say,edit})},set(id){tool=id;reset()},
    lock(a){if(tool==="move")return parts.lock(a);if(!anchor||tool!=="line")return;lock=lock===a?null:a;say(lock?`Заблокирована ось ${lock.toUpperCase()}.`:"Блокировка снята.")},
    shift(down){if(down&&!lock&&last?.axis)lock=last.axis;else if(!down)lock=null}};
}
