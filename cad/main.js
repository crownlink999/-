// Сборка приложения: документ + стек команд + вьюпорт + оболочка.
import {Model,EMPTY} from "./core/document.js";
import {CommandStack} from "./core/commands.js";
import {parseVCB,fmt} from "./core/units.js";
import {Viewport} from "./view/viewport.js";
import {buildShell} from "./ui/shell.js";
import {renderPanels} from "./ui/panels.js";
import {TOOLS,OVERFLOW} from "./spec.js";
import {renderStructure} from "./parts.js";
import {makeTools} from "./tools.js";

buildShell(document.getElementById("app"));
const $=id=>document.getElementById(id);
const model=new Model(),selection=new Set(),ALL=[...TOOLS,...OVERFLOW.flatMap(g=>g[1])];
let savedState=0,tool=ALL[0],lastBlock=null,fitted=false;
const stack=new CommandStack((kind,c)=>{lastBlock=kind==="do"?c.block?.id??null:null;status()});
let view;
try{view=new Viewport($("view"))}catch(e){$("view").innerHTML='<p class="err">3D не запустилось: браузер не поддерживает WebGL.</p>';throw e}
const cam=view.cam;
const say=t=>$("prompt").textContent=t;
const tools=makeTools({view,model,stack,selection,say,refresh:()=>refresh()});

function refresh(){
  for(const id of[...selection])if(typeof id==="number"?!model.block(id):id.startsWith("e:")&&!model.data.geo.e[id.slice(2)])selection.delete(id);
  view.sync(model.data,selection);renderPanels(model.data,selection,cam);renderStructure(model.data,selection);
  if(document.activeElement!==$("modelName"))$("modelName").value=model.data.name;
  status();
}
function status(){
  $("savedText").textContent=stack.state===savedState?"Сохранено":"Не сохранено";
  document.querySelector('[data-testid="homebar-undoButton"]').disabled=!stack.canUndo;
  document.querySelector('[data-testid="homebar-redoButton"]').disabled=!stack.canRedo;
}
model.subscribe(refresh);

// ---- операции ----
function save(){if(model.saveLocal()){savedState=stack.state;status();say("Сохранено в этом браузере.")}else say("Браузер не дал сохранить. Скачайте файл: меню, «Сохранить как».")}
function undo(){tools.reset();const c=stack.undo();say(c?`Отменено: ${c.label}`:"Отменять нечего.")}
function redo(){tools.reset();const c=stack.redo();say(c?`Возвращено: ${c.label}`:"Возвращать нечего.")}
function remove(){if(!selection.size){say("Сначала выберите объект.");return}tools.remove();say("Удалено. Ctrl+Z вернёт.")}
function addBlock(){const right=Math.max(-100,...model.data.blocks.map(b=>b.x+b.w)),cmd=stack.run(model.addBlock({x:right+100}));
  lastBlock=cmd.block.id;selection.clear();selection.add(cmd.block.id);refresh();say("Пробный щит 600×400×16. Наберите новый размер, например 800,520, и нажмите Enter.")}
function download(){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([model.toJSON()],{type:"application/json"}));
  a.download=(model.data.name.replace(/[^\p{L}\p{N} _.-]/gu,"")||"model")+".json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function fresh(){if(stack.state!==savedState&&!confirm("Несохранённые изменения пропадут. Создать новую модель?"))return;selection.clear();stack.clear();savedState=0;model.load(EMPTY());cam.extents(view.bounds())}
function extents(){cam.extents(view.bounds(selection))}

function setTool(id){
  const t=ALL.find(x=>x.id===id);if(!t)return;$("drawer").hidden=true;
  if(t.stage>1){say(`«${t.label}» появится на этапе ${t.stage}.`);return}
  if(id==="zoomExtents")return extents();
  if(id==="shape2d")return tools.shape();
  tool=t;tools.set(id);document.querySelectorAll("[data-tool]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.tool===id));
  view.canvas.dataset.cursor=id;say(t.prompt);
}

// ---- кнопки и поля ----
const actions={
  menu:()=>$("menu").hidden=!$("menu").hidden,overflow:()=>$("drawer").hidden=!$("drawer").hidden,
  sidebar:()=>{$("app").classList.toggle("side-toggled")},undo,redo,save,
  new:fresh,open:()=>$("file").click(),import:()=>$("file").click(),saveAs:download,export:download,
  settings:()=>{const d=document.querySelector('[data-panel="modelInfo"]');d.open=true;const s=$("sidebar");if(getComputedStyle(s).display==="none")$("app").classList.toggle("side-toggled");d.scrollIntoView()},
  home:()=>location.href="index.html",add:addBlock};
$("app").addEventListener("click",e=>{
  const b=e.target.closest("button");
  if(!e.target.closest("#menu,[data-act='menu']"))$("menu").hidden=true;
  if(!b)return;
  if(b.dataset.act){actions[b.dataset.act]?.();if(b.dataset.act!=="menu")$("menu").hidden=true}
  else if(b.dataset.tool)setTool(b.dataset.tool);
  else if(b.dataset.view){cam.view(b.dataset.view);extents()}
  else if(b.dataset.proj){cam.setOrtho(b.dataset.proj==="ortho");renderPanels(model.data,selection,cam)}
});
$("app").addEventListener("input",e=>{if(e.target.id==="fov"){cam.setFov(+e.target.value);$("fovVal").textContent=Math.round(cam.fov)+"°"}});
$("app").addEventListener("change",e=>{
  const t=e.target,d=model.data;
  if(t.id==="modelName"){const v=t.value.trim()||"Без названия";if(v!==d.name)stack.run(model.set(d,"name",v,"Переименовать"));t.value=model.data.name}
  else if(t.dataset.set){const k=t.dataset.set,v=t.type==="checkbox"?t.checked:+t.value;stack.run(model.set(d.settings,k,v,"Настройка"))}
  else if(t.dataset.block){const b=model.block([...selection][0]),k=t.dataset.block;if(!b)return;
    let v=k==="name"?t.value.trim()||b.name:Number(t.value);
    if(k!=="name"&&(!Number.isFinite(v)||("wdh".includes(k)&&v<=0))){say("Нужно положительное число.");return}
    t.blur();stack.run(model.set(b,k,v,"Изменить щит"))}
});
$("file").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;
  try{model.load(await f.text());selection.clear();stack.clear();savedState=-1;refresh();extents();say("Открыт файл "+f.name)}catch(err){say("Не открылось: "+err.message)}});

// ---- поле «Измерения»: цифры ловятся без щелчка по полю ----
const vcb=$("measurements-box");
function commitVCB(){
  const r=parseVCB(vcb.value),text=vcb.value;vcb.value="";vcb.blur();
  if(!r){say(`Не понял «${text}». Примеры: 800 или 800,520`);return}
  if(tool.id==="zoom"&&r.type==="values"){cam.setFov(r.values[0]);renderPanels(model.data,selection,cam);say(`Угол обзора ${Math.round(cam.fov)}°`);return}
  if(r.type==="array"&&tools.array(r))return;
  if(r.type==="values"&&tools.value(r.values))return;
  const b=model.block(lastBlock);
  if(b&&r.type==="values"&&r.values.every(v=>v>0)){const keys=["w","d","h"],id=b.id;
    stack.transaction("Размер щита",()=>r.values.slice(0,3).forEach((v,i)=>stack.run(model.set(b,keys[i],v,"Размер"))));
    lastBlock=id;say(`Щит: ${fmt(b.w)} × ${fmt(b.d)} × ${fmt(b.h)}`);return}
  say("Сейчас нет операции, к которой применить число.");
}
addEventListener("keydown",e=>{
  if(e.target===vcb){if(e.key==="Enter"){e.preventDefault();commitVCB()}else if(e.key==="Escape"){vcb.value="";vcb.blur()}return}
  if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)){if(e.key==="Enter"||e.key==="Escape")e.target.blur();return}
  const c=e.ctrlKey||e.metaKey,k=e.code;   // по месту клавиши: раскладка не важна
  const run=f=>{e.preventDefault();f()};
  if(c&&k==="KeyZ")return run(e.shiftKey?redo:undo);
  if(c&&k==="KeyY")return run(redo);
  if(c&&k==="KeyS")return run(save);
  if(c&&e.shiftKey&&k==="KeyE")return run(extents);
  if(c&&k==="KeyA")return run(()=>{model.data.blocks.forEach(b=>selection.add(b.id));Object.keys(model.data.geo.e).forEach(i=>selection.add("e:"+i));refresh()});
  if(c||e.altKey)return;
  if(e.key==="Shift")return tools.shift(true);
  const ax={ArrowRight:"x",ArrowLeft:"y",ArrowUp:"z"}[k];if(ax)return run(()=>tools.lock(ax));
  if(k==="Escape"&&tools.busy)return run(()=>{tools.reset();vcb.value="";say(tool.prompt)});
  if(k==="Delete"||(k==="Backspace"&&!vcb.value))return run(remove);
  if(k==="Escape")return run(()=>{$("menu").hidden=$("drawer").hidden=true;selection.clear();vcb.value="";refresh();setTool("select")});
  if(e.key==="Enter"&&vcb.value)return run(commitVCB);
  if(k==="Backspace")return run(()=>vcb.value=vcb.value.slice(0,-1));
  // цифры и знаки массивов; буква после цифр нужна для единиц (800мм)
  if(/^[0-9]$/.test(e.key)||(/^[.,;*/\- ]$/.test(e.key)&&(vcb.value||/^[*/\-]$/.test(e.key)))||(vcb.value&&/^[мсmcx×]$/i.test(e.key)))return run(()=>vcb.value+=e.key);
  if(e.shiftKey&&k==="KeyW")return run(()=>setTool("zoomWindow"));
  if(k==="Space")return run(()=>setTool(e.shiftKey?"lasso":"select"));
  const t=!e.shiftKey&&ALL.find(t=>t.key.length===1&&k==="Key"+t.key);if(t)run(()=>setTool(t.id));
});

addEventListener("keyup",e=>{if(e.key==="Shift")tools.shift(false)});
// ---- мышь и касания ----
const canvas=view.canvas,pointers=new Map(),marquee=$("marquee");let drag=null;
const local=e=>{const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
canvas.addEventListener("contextmenu",e=>e.preventDefault());
canvas.addEventListener("mousedown",e=>e.preventDefault());
canvas.addEventListener("pointerdown",e=>{
  if(document.activeElement!==vcb)document.activeElement?.blur();
  $("menu").hidden=$("drawer").hidden=true;
  try{canvas.setPointerCapture(e.pointerId)}catch{}
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size>1){drag={mode:"pinch",moved:99};marquee.hidden=true;return}
  let mode="click";
  if(e.button===1)mode=e.shiftKey?"pan":"orbit";
  else if(e.button===2)mode="orbit";
  else if(tool.id==="orbit")mode="orbit";else if(tool.id==="pan")mode="pan";else if(tool.id==="zoom")mode="zoom";else if(tool.id==="zoomWindow")mode="window";
  else if(tool.id==="eraser")mode="erase";
  else if(e.pointerType==="touch")mode="touch";
  drag={mode,moved:0,from:local(e),button:e.button};
  if(mode==="erase")tools.erase(e);
});
canvas.addEventListener("pointermove",e=>{
  const p=pointers.get(e.pointerId);if(!p||!drag){if(e.pointerType!=="touch")tools.hover(e);return}
  const dx=e.clientX-p.x,dy=e.clientY-p.y;
  if(pointers.size===2){
    const[a,b]=[...pointers.values()],other=a===p?b:a,d0=Math.hypot(p.x-other.x,p.y-other.y);
    p.x=e.clientX;p.y=e.clientY;const d1=Math.hypot(p.x-other.x,p.y-other.y);
    cam.pan(dx/2,dy/2);if(d1>0)cam.zoom(d0/d1,view.ndc({clientX:(p.x+other.x)/2,clientY:(p.y+other.y)/2}));return}
  p.x=e.clientX;p.y=e.clientY;drag.moved+=Math.abs(dx)+Math.abs(dy);
  if(drag.mode==="erase")tools.erase(e);
  else if(drag.mode==="click")tools.hover(e);
  else if(drag.mode==="orbit"||(drag.mode==="touch"&&drag.moved>8))cam.orbit(dx,dy);
  else if(drag.mode==="pan")cam.pan(dx,dy);
  else if(drag.mode==="zoom")cam.zoom(Math.exp(dy*.006));
  else if(drag.mode==="window"){const q=local(e),f=drag.from;drag.to=q;marquee.hidden=false;Object.assign(marquee.style,{left:Math.min(q.x,f.x)+"px",top:Math.min(q.y,f.y)+"px",width:Math.abs(q.x-f.x)+"px",height:Math.abs(q.y-f.y)+"px"})}
});
const end=e=>{
  if(!pointers.delete(e.pointerId)||!drag)return;if(pointers.size)return;
  const g=drag;drag=null;
  if(g.mode==="window"){marquee.hidden=true;if(g.to){cam.window(g.from.x,g.from.y,g.to.x,g.to.y);setTool("select")}return}
  if(e.type!=="pointerup"||g.moved>8||g.button!==0||!["click","touch"].includes(g.mode))return;
  lastBlock=null;tools.click(e);
};
canvas.addEventListener("pointerup",end);canvas.addEventListener("pointercancel",end);
canvas.addEventListener("wheel",e=>{e.preventDefault();cam.zoom(Math.exp(Math.sign(e.deltaY)*Math.min(Math.abs(e.deltaY),120)*.0015),view.ndc(e))},{passive:false});
addEventListener("beforeunload",e=>{if(stack.state!==savedState){e.preventDefault();e.returnValue=""}});

if(!model.loadLocal())refresh();
cam.extents(view.bounds());setTool("select");
window.cad={model,stack,cam,selection};   // для проверки из консоли
