// Документ модели: только данные, без Three.js. Все изменения идут через CommandStack.
// Оси: X ширина (вправо), Y высота (вверх), Z глубина (на зрителя).
import {EMPTY_GEO} from "./geometry.js";
const KEY="cad.model.v1";
export const EMPTY=()=>({format:"shkaf-cad",version:2,name:"Без названия",settings:{step:10,precision:0,grid:true,axes:true,edges:true,xray:false},blocks:[],geo:EMPTY_GEO(),nextId:1});
export class Model{
  constructor(){this.data=EMPTY();this.listeners=new Set()}
  subscribe(f){this.listeners.add(f)}
  emit(){this.listeners.forEach(f=>f(this.data))}
  load(json){const d=typeof json==="string"?JSON.parse(json):json;if(d?.format!=="shkaf-cad")throw new Error("Это не файл модели этого редактора.");
    const e=EMPTY();this.data={...e,...d,settings:{...e.settings,...d.settings},blocks:d.blocks??[],geo:d.geo??EMPTY_GEO()};
    // версия 1 была с осью Z вверх
    if((d.version??1)<2){this.data.blocks=this.data.blocks.map(b=>({...b,y:b.z,z:-b.y-b.d}));this.data.version=2}this.emit()}
  toJSON(){return JSON.stringify(this.data)}
  saveLocal(){try{localStorage.setItem(KEY,this.toJSON());return true}catch{return false}}
  loadLocal(){try{const s=localStorage.getItem(KEY);if(s){this.load(s);return true}}catch(e){console.warn(e)}return false}
  // ---- команды (каждая возвращает объект для CommandStack) ----
  set(obj,key,value,label){const before=obj[key];return{label,do:()=>{obj[key]=value;this.emit()},undo:()=>{obj[key]=before;this.emit()}}}
  addBlock(b){const block={id:this.data.nextId,name:`Щит ${this.data.nextId}`,x:0,y:0,z:0,w:600,h:16,d:400,...b};
    return{label:"Добавить щит",block,do:()=>{this.data.blocks.push(block);this.data.nextId=Math.max(this.data.nextId,block.id+1);this.emit()},
      undo:()=>{this.data.blocks=this.data.blocks.filter(x=>x.id!==block.id);this.emit()}}}
  removeBlocks(ids){let before;return{label:"Удалить",do:()=>{before=this.data.blocks;this.data.blocks=before.filter(b=>!ids.includes(b.id));this.emit()},
    undo:()=>{this.data.blocks=before;this.emit()}}}
  block(id){return this.data.blocks.find(b=>b.id===id)}
}
