// Разметка оболочки: верхняя панель, левые инструменты, правые инспекторы, нижняя строка.
import {TOOLS,OVERFLOW,PANELS} from "../spec.js";
const btn=(t,cls="")=>`<button class="tool ${cls}${t.stage>1?" later":""}" data-tool="${t.id}" data-testid="tools-${t.id}" title="${t.label}${t.key?` (${t.key})`:""}${t.stage>1?`. Появится на этапе ${t.stage}`:""}"><span aria-hidden="true">${t.icon}</span><em>${t.label}</em></button>`;
const MENU=[["new","Создать"],["open","Открыть"],["saveAs","Сохранить как"],["import","Импорт"],["export","Экспорт"],["settings","Настройки приложения"],["home","Вернуться к шкафам"]];
export function buildShell(root){
  root.innerHTML=`
<header class="homebar" data-testid="homebar">
  <button data-testid="homebar-menuButton" data-act="menu" title="Меню" aria-haspopup="true">☰</button>
  <input data-testid="homebar-rename" id="modelName" aria-label="Название модели" autocomplete="off">
  <button data-testid="homebar-undoButton" data-act="undo" title="Отменить (Ctrl+Z)">↶</button>
  <button data-testid="homebar-redoButton" data-act="redo" title="Вернуть (Ctrl+Y)">↷</button>
  <button data-testid="homebar-save" data-act="save" title="Сохранить все изменения (Ctrl+S)">💾</button>
  <span data-testid="homebar-savedText" id="savedText"></span>
  <span class="grow"></span>
  <a class="link" href="index.html">← Шкафы и раскрой</a>
  <button data-act="sidebar" title="Инспекторы" aria-label="Инспекторы">☷</button>
</header>
<nav class="menu" id="menu" hidden>${MENU.map(([k,n])=>`<button data-act="${k}" data-testid="homebar-${k}">${n}</button>`).join("")}</nav>
<aside class="toolbar" data-testid="toolbar">${TOOLS.map(t=>btn(t)).join("")}<button class="tool" data-act="overflow" data-testid="tools-overflow" title="Ещё инструменты"><span>⋯</span></button></aside>
<div class="drawer" id="drawer" hidden>${OVERFLOW.map(([g,list])=>`<h3>${g}</h3><div class="group">${list.map(t=>btn(t,"wide")).join("")}</div>`).join("")}</div>
<main class="view" id="view"><button class="try" data-act="add">＋ Пробный щит</button><div id="marquee" hidden></div></main>
<aside class="sidebar" id="sidebar" data-testid="rightSidebar">${PANELS.map(([id,name,stage],i)=>`<details data-panel="${id}" ${id==="entityInfo"?"open":""}><summary>${name}${stage>1?`<small>этап ${stage}</small>`:""}</summary><div class="body" id="p-${id}">${stage>1?`<p class="mut">Появится на этапе ${stage}.</p>`:""}</div></details>`).join("")}</aside>
<footer class="bottombar" data-testid="bottombar">
  <span id="prompt" role="status"></span>
  <label id="measure-box-container"><span id="measurements-box-label">Измерения</span><input id="measurements-box" autocomplete="off" inputmode="decimal"></label>
</footer>
<input type="file" id="file" accept=".json,application/json" hidden>`;
}
