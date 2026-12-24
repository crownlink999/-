// Рабочие инспекторы этапа 1: данные объекта, стили, сцены/камера, отображение, данные модели.
import {VIEWS} from "../spec.js";
import {fmt} from "../core/units.js";
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const check=(key,label,on)=>`<label class="check"><input type="checkbox" data-set="${key}" ${on?"checked":""}>${label}</label>`;
export function renderPanels(data,selection,cam){
  const $=id=>document.getElementById("p-"+id),s=data.settings,sel=data.blocks.filter(b=>selection.has(b.id)),p=s.precision;
  const num=(k,n,v)=>`<label>${n}<input type="number" step="any" data-block="${k}" value="${+v.toFixed(3)}"></label>`;
  if(!document.activeElement?.closest("#p-entityInfo"))$("entityInfo").innerHTML=
    sel.length===1?`<label>Имя<input data-block="name" value="${esc(sel[0].name)}"></label><div class="g3">${num("w","Длина X",sel[0].w)}${num("d","Глубина Y",sel[0].d)}${num("h","Высота Z",sel[0].h)}${num("x","X",sel[0].x)}${num("y","Y",sel[0].y)}${num("z","Z",sel[0].z)}</div><p class="mut">Объём: ${(sel[0].w*sel[0].d*sel[0].h/1e9).toFixed(4).replace(".",",")} м³. Размер: ${fmt(sel[0].w,p)} × ${fmt(sel[0].d,p)} × ${fmt(sel[0].h,p)}</p>`
    :`<p class="mut">${sel.length?`Выбрано объектов: ${sel.length}.`:"Ничего не выбрано."}</p>`;
  $("styles").innerHTML=check("edges","Показывать рёбра",s.edges)+check("xray","Рентген (X-Ray)",s.xray)+`<p class="mut">Скрытые линии и каркас появятся на этапе 5.</p>`;
  $("scenes").innerHTML=`<div class="views">${VIEWS.map(([k,n])=>`<button data-view="${k}" data-testid="standardView-${k}">${n}</button>`).join("")}</div>
    <div class="seg"><button data-proj="persp" aria-pressed="${!cam.ortho}">Перспектива</button><button data-proj="ortho" aria-pressed="${cam.ortho}">Параллельная</button></div>
    <label>Угол обзора: <b id="fovVal">${Math.round(cam.fov)}°</b><input type="range" id="fov" min="10" max="90" value="${cam.fov}"></label>`;
  $("display").innerHTML=check("axes","Оси",s.axes)+check("grid","Сетка на полу",s.grid);
  if(!document.activeElement?.closest("#p-modelInfo"))$("modelInfo").innerHTML=`<p class="mut">Единицы длины: миллиметры.</p>
    <label>Привязка по длине<select data-set="step">${[0,1,5,10,50].map(v=>`<option value="${v}" ${v===s.step?"selected":""}>${v?v+" мм":"выключена"}</option>`).join("")}</select></label>
    <label>Точность отображения<select data-set="precision">${[0,1,2].map(v=>`<option value="${v}" ${v===p?"selected":""}>${["0","0,0","0,00"][v]} мм</option>`).join("")}</select></label>`;
}
