// Привязки как в SketchUp: конец, середина, на ребре, на грани, по оси
import * as THREE from "three";
import {pt,faces,triangles} from "../core/geometry.js";
export const AXIS={x:new THREE.Vector3(1,0,0),y:new THREE.Vector3(0,1,0),z:new THREE.Vector3(0,0,1)};
export const COLOR={x:"#d32f2f",y:"#2e8b3d",z:"#1e63d0"};
export function ray(view,e){const r=new THREE.Raycaster();r.setFromCamera(view.ndc(e),view.cam.camera);return r.ray}
export function screen(view,p){const v=p.clone().project(view.cam.camera),c=view.canvas;return{x:(v.x+1)/2*c.clientWidth,y:(1-v.y)/2*c.clientHeight}}
const onLine=(rr,a,dir)=>{const w=a.clone().sub(rr.origin),b=dir.dot(rr.direction),den=1-b*b;return a.clone().addScaledVector(dir,den<1e-4?0:(b*rr.direction.dot(w)-dir.dot(w))/den)};
export function hitFace(view,g,e){const rr=ray(view,e);let best=null;
  for(const f of faces(g)){const t=triangles(g,f);for(let i=0;i<t.length;i+=3){const x=rr.intersectTriangle(t[i],t[i+1],t[i+2],false,new THREE.Vector3());if(x){const d=x.distanceTo(rr.origin);if(!best||d<best.d)best={f,p:x,d}}}}return best}
export function hitEdge(view,g,e,px){const rr=ray(view,e),r=view.canvas.getBoundingClientRect(),m={x:e.clientX-r.left,y:e.clientY-r.top};let best=null;
  for(const[id,ed]of Object.entries(g.e)){const p=new THREE.Vector3();rr.distanceSqToSegment(pt(g,ed.a),pt(g,ed.b),null,p);const s=screen(view,p),d=Math.hypot(s.x-m.x,s.y-m.y);if(d<px&&(!best||d<best.d))best={id,p,d}}return best}
/** anchor: начало текущей операции; lock: "x"|"y"|"z" */
export function infer(view,g,e,{anchor,lock,step}={}){
  const r=view.canvas.getBoundingClientRect(),m={x:e.clientX-r.left,y:e.clientY-r.top},px=e.pointerType==="touch"?20:10,rr=ray(view,e);
  const near=list=>list.map(p=>{const s=screen(view,p);return{p,d:Math.hypot(s.x-m.x,s.y-m.y)}}).filter(o=>o.d<px).sort((a,b)=>a.d-b.d)[0]?.p;
  let res=null,p;
  if(p=near([new THREE.Vector3(),...Object.keys(g.v).map(i=>pt(g,i))]))res={p,type:"end",label:"Конечная точка"};
  else if(p=near(Object.values(g.e).map(x=>pt(g,x.a).add(pt(g,x.b)).multiplyScalar(.5))))res={p,type:"mid",label:"Середина"};
  else{const ed=hitEdge(view,g,e,px),f=!ed&&hitFace(view,g,e);if(ed)res={p:ed.p,type:"edge",label:"На ребре"};else if(f)res={p:f.p,type:"face",label:"На грани",normal:f.f.n}}
  const axisRes=(a,q)=>({p:q,type:"axis",axis:a,label:`По оси ${a.toUpperCase()}`});
  if(lock&&anchor){const q=res?anchor.clone().addScaledVector(AXIS[lock],res.p.clone().sub(anchor).dot(AXIS[lock])):onLine(rr,anchor,AXIS[lock]);
    if(!res&&step){const t=Math.round(q.clone().sub(anchor).dot(AXIS[lock])/step)*step;q.copy(anchor).addScaledVector(AXIS[lock],t)}return axisRes(lock,q)}
  if(res)return res;
  if(anchor)for(const a in AXIS){const q=onLine(rr,anchor,AXIS[a]),s=screen(view,q);if(Math.hypot(s.x-m.x,s.y-m.y)<px&&q.distanceTo(anchor)>1){if(step)q.copy(anchor).addScaledVector(AXIS[a],Math.round(q.clone().sub(anchor).dot(AXIS[a])/step)*step);return axisRes(a,q)}}
  // свободная точка: пол, а при взгляде вдоль пола вертикальная плоскость
  const d=rr.direction,n=Math.abs(d.y)>.25?AXIS.y:Math.abs(d.z)>Math.abs(d.x)?AXIS.z:AXIS.x;
  const q=rr.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n,anchor??new THREE.Vector3()),new THREE.Vector3())??rr.at(3000,new THREE.Vector3());
  if(step)for(const k of["x","y","z"])if(!n[k])q[k]=Math.round(q[k]/step)*step;
  return{p:q,type:"free",normal:n.clone()}}
