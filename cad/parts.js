// Этап 4: детали (щиты): перемещение с «дистанцией», копии, поворот, масштаб, группы, выравнивание, размеры
import * as THREE from "three";
import {removeEdges,faces,pt} from "./core/geometry.js";
import {infer,screen,hitFace,ray} from "./view/inference.js";
import {fmt} from "./core/units.js";
export const PARTS=["move","rotate","scale","dimensions"];
const K=["x","y","z"],S={x:"w",y:"h",z:"d"};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
/** сдвиг, обрезанный так, чтобы щиты не входили друг в друга и в пол */
export function clamp(moving,others,delta){
  const m=moving.map(b=>({...b})),res={x:0,y:0,z:0};
  for(const k of["x","z","y"]){let d=delta[k];const[i,j]=K.filter(a=>a!==k);
    for(const a of m){
      for(const o of others)if([i,j].every(t=>a[t]<o[t]+o[S[t]]-.01&&o[t]<a[t]+a[S[t]]-.01)){
        const front=o[k]-a[k]-a[S[k]],back=o[k]+o[S[k]]-a[k];
        if(d>0&&front>-.01)d=Math.min(d,Math.max(0,front));if(d<0&&back<.01)d=Math.max(d,Math.min(0,back))}
      if(k==="y"&&d<0&&a.y>=0)d=Math.max(d,-a.y)}
    m.forEach(a=>a[k]+=d);res[k]=d}
  return res;
}
export function makeParts({view,model,stack,selection,say,draw,tip,editGeo}){
  let s=null,last=null;
  const blocks=()=>model.data.blocks,picked=()=>blocks().filter(b=>selection.has(b.id)&&!b.hidden);
  const edit=(label,fn)=>{const before=[...blocks()],after=structuredClone(before);fn(after);const set=a=>{model.data.blocks=[...a];model.emit()};stack.run({label,do:()=>set(after),undo:()=>set(before)})};
  const change=(label,fn)=>{if(!picked().length){say("Сначала выберите деталь.");return false}edit(label,a=>fn(a.filter(b=>selection.has(b.id)&&!b.hidden),a));return true};
  const reset=()=>{s=null;tip.style.display="none";draw([])};
  const show=(p,text)=>{const q=screen(view,p);Object.assign(tip.style,{display:"block",left:q.x+"px",top:q.y+"px"});tip.textContent=text};
  const choose=e=>{const id=view.pick(e);if(id===null)return;if(!selection.has(id)){const b=model.block(id);selection.clear();blocks().filter(x=>x.id===id||(b.group&&x.group===b.group)).forEach(x=>selection.add(x.id));model.emit()}return id};
  /** перемещение или копии: n штук с шагом delta */
  function place(ids,delta,copy,free,n=1,divide=false){
    const move=blocks().filter(b=>ids.includes(b.id));
    const d=free?delta:clamp(move,blocks().filter(b=>!b.hidden&&(copy||!ids.includes(b.id))),delta);
    edit(copy?"Копия":"Переместить",a=>{
      if(!copy)return a.filter(b=>ids.includes(b.id)).forEach(b=>K.forEach(k=>b[k]+=d[k]));
      selection.clear();
      for(let c=1;c<=n;c++)for(const b of move){const id=model.data.nextId++,t=divide?c/n:c;
        a.push({...b,id,name:b.name,x:b.x+d.x*t,y:b.y+d.y*t,z:b.z+d.z*t});selection.add(id)}});
    last={ids,delta:d,copy,rev:stack.state};
    say(copy?"Скопировано. Наберите *3 (повторить) или /3 (разделить) и Enter.":"Перемещено.");
  }
  function hover(tool,e){
    if(tool!=="move"&&tool!=="dimensions")return;
    const i=infer(view,model.data.geo,e,{anchor:s?.a,lock:s?.lock,step:model.data.settings.step});
    if(s){s.b=i.p;draw([s.a,s.b])}show(i.p,[i.label,s&&fmt(s.a.distanceTo(i.p))].filter(Boolean).join(" · ")||"Точка");return i;
  }
  function click(tool,e){
    if(tool==="rotate"||tool==="scale"){choose(e);if(tool==="rotate")rotate(90);else say("Введите коэффициент, например 1.5, и Enter. Толщина не меняется.");return}
    if(!s){let a;if(tool==="move"){const id=choose(e);if(id===undefined){say("Щёлкните по детали. Из нарисованного объёма сначала сделайте деталь.");return}
        a=new THREE.Vector3();if(!ray(view,e).intersectBox(new THREE.Box3().setFromObject(view.blocks.children.find(m=>m.userData.id===id)),a))return}
      else a=hover(tool,e).p.clone();
      s={a,b:a.clone()};say(tool==="move"?"Куда? Расстояние + Enter. Ctrl: копия, Alt: сквозь детали, стрелки: ось.":"Вторая точка размера.");return}
    hover(tool,e);const{a,b}=s;reset();
    if(tool==="move")place(picked().map(x=>x.id),b.clone().sub(a),e.ctrlKey||e.metaKey,e.altKey);
    else if(a.distanceTo(b)>1){editGeo("Размер",g=>(g.dims??=[]).push({a:a.toArray(),b:b.toArray()}));say("Размер поставлен. Ctrl+Z уберёт.")}
  }
  function rotate(angle){
    const turns=((Math.round(angle/90)%4)+4)%4;if(angle%90){say("Пока только повороты, кратные 90°.");return}
    change("Повернуть",list=>{const lo=k=>Math.min(...list.map(b=>b[k])),hi=k=>Math.max(...list.map(b=>b[k]+b[S[k]])),cx=(lo("x")+hi("x"))/2,cz=(lo("z")+hi("z"))/2;
      for(let t=0;t<turns;t++)for(const b of list){const x=cx+(b.z-cz),z=cz-(b.x+b.w-cx);[b.x,b.z,b.w,b.d]=[x,z,b.d,b.w]}});
  }
  function value(tool,[n]){
    if(tool==="rotate"){rotate(n);return true}
    if(tool==="scale"){if(!(n>0))return false;change("Масштаб",list=>{const o=Object.fromEntries(K.map(k=>[k,Math.min(...list.map(b=>b[k]))]));
      for(const b of list){const thin=Math.min(b.w,b.h,b.d);for(const k of K){b[k]=o[k]+(b[k]-o[k])*n;if(b[S[k]]!==thin)b[S[k]]=Math.round(b[S[k]]*n)}}});return true}
    if(tool!=="move"||!s)return false;
    const d=s.b.clone().sub(s.a);if(!d.length())return false;reset();place(picked().map(x=>x.id),d.setLength(n),false,false);return true;
  }
  function array({op,count}){
    if(!last?.copy||last.rev!==stack.state)return false;stack.undo();
    place(last.ids,last.delta,true,true,count,op==="divide");return true;
  }
  // ---- действия из панели «Структура проекта» ----
  function makePart(){
    const g=model.data.geo,F=faces(g),ids=new Set();
    for(const i of selection){const t=String(i);if(t.startsWith("e:")){const x=g.e[t.slice(2)];if(x){ids.add(x.a);ids.add(x.b)}}else if(t.startsWith("f:"))F.find(f=>f.key===t.slice(2))?.loop.forEach(v=>ids.add(+v))}
    for(let grew=true;grew;){grew=false;for(const x of Object.values(g.e))if(ids.has(x.a)!==ids.has(x.b)){ids.add(x.a);ids.add(x.b);grew=true}}
    const P=[...ids].map(i=>pt(g,i)),box=new THREE.Box3().setFromPoints(P),size=box.getSize(new THREE.Vector3());
    if(P.length!==8||Math.min(size.x,size.y,size.z)<.5||!P.every(p=>K.every(k=>Math.abs(p[k]-box.min[k])<.5||Math.abs(p[k]-box.max[k])<.5))){say("Деталью пока можно сделать только прямоугольный щит: выберите его ребро или грань.");return}
    stack.transaction("Создать деталь",()=>{
      editGeo("Деталь",x=>removeEdges(x,Object.keys(x.e).filter(k=>ids.has(x.e[k].a))));
      const c=stack.run(model.addBlock({x:box.min.x,y:box.min.y,z:box.min.z,w:size.x,h:size.y,d:size.z}));selection.clear();selection.add(c.block.id)});
    model.emit();say("Деталь создана: её можно перемещать и включать в группу.");
  }
  const align=(k,mode)=>change("Выровнять",l=>{if(l.length<2)return;const lo=Math.min(...l.map(b=>b[k])),hi=Math.max(...l.map(b=>b[k]+b[S[k]]));
    l.forEach(b=>b[k]=mode==="min"?lo:mode==="max"?hi-b[S[k]]:(lo+hi-b[S[k]])/2)});
  const spread=k=>change("Распределить",l=>{if(l.length<3)return;l.sort((a,b)=>a[k]-b[k]);const end=l.at(-1),gap=(end[k]+end[S[k]]-l[0][k]-l.reduce((n,b)=>n+b[S[k]],0))/(l.length-1);
    let p=l[0][k];l.forEach(b=>{b[k]=p;p+=b[S[k]]+gap})});
  document.getElementById("p-components").addEventListener("click",e=>{
    const d=e.target.closest("button")?.dataset;if(!d)return;
    if(d.part==="make")makePart();
    else if(d.part==="group"||d.part==="ungroup"){const name=d.part==="group"?prompt("Название группы (вложенность через /)","Шкаф/Секция 1")?.trim():"";if(name!==undefined)change("Группа",l=>l.forEach(b=>b.group=name))}
    else if(d.part==="hide")change("Скрыть",l=>l.forEach(b=>b.hidden=true));
    else if(d.part==="show")edit("Показать всё",a=>a.forEach(b=>b.hidden=false));
    else if(d.align)align(...d.align.split(","));
    else if(d.spread)spread(d.spread);
    else if(d.id||d.group!==undefined){if(!e.shiftKey&&!e.ctrlKey)selection.clear();blocks().filter(b=>d.id?b.id==d.id:(b.group||"")===d.group).forEach(b=>selection.add(b.id));model.emit()}
  });
  return{hover,click,value,array,reset,get busy(){return!!s},lock(a){if(s){s.lock=s.lock===a?null:a;say(s.lock?`Ось ${a.toUpperCase()}.`:"Блокировка снята.")}}};
}
export function renderStructure(data,selection){
  const groups=Map.groupBy?Map.groupBy(data.blocks,b=>b.group||""):data.blocks.reduce((m,b)=>m.set(b.group||"",[...(m.get(b.group||"")??[]),b]),new Map());
  const btn=(a,t)=>`<button ${a}>${t}</button>`;
  document.getElementById("p-components").innerHTML=
    `<div class="views">${btn('data-part="make"',"Сделать деталью")}${btn('data-part="group"',"В группу")}${btn('data-part="ungroup"',"Разгруппировать")}${btn('data-part="hide"',"Скрыть")}${btn('data-part="show"',"Показать всё")}</div>`+
    [...groups].sort().map(([g,l])=>`<div class="views">${btn(`data-group="${esc(g)}"`,`<b>${esc(g||"Без группы")}</b> (${l.length})`)}</div><div class="views">${l.map(b=>btn(`data-id="${b.id}" aria-pressed="${selection.has(b.id)}"`,esc(b.name)+(b.hidden?" (скрыт)":""))).join("")}</div>`).join("")+
    `<p class="mut">Выровнять выбранные</p><div class="views">${[["x,min","Влево"],["x,max","Вправо"],["y,min","Вниз"],["y,max","Вверх"],["z,min","Назад"],["z,max","Вперёд"],["x,mid","Центр X"],["z,mid","Центр Z"]].map(([a,t])=>btn(`data-align="${a}"`,t)).join("")}</div>
    <p class="mut">Распределить с равными зазорами</p><div class="views">${[["x","По ширине"],["y","По высоте"],["z","По глубине"]].map(([a,t])=>btn(`data-spread="${a}"`,t)).join("")}</div>`;
}
