// Отрисовка: сцена, сетка на полу, оси XYZ, щиты из документа. Кадр рисуется только по запросу.
import * as THREE from "three";
import {CameraController} from "./camera.js";
import {faces,triangles,pt} from "../core/geometry.js";
const AXES=[[1,0,0,0xd32f2f],[0,1,0,0x2e8b3d],[0,0,1,0x1e63d0]];
export class Viewport{
  constructor(host){
    this.host=host;this.renderer=new THREE.WebGLRenderer({antialias:true});this.renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));
    const c=this.canvas=this.renderer.domElement;c.id="canvas";c.dataset.testid="mainCanvas";host.prepend(c);
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0xf4f5f6);
    this.scene.add(new THREE.HemisphereLight(0xffffff,0x8a8480,.95));const sun=new THREE.DirectionalLight(0xffffff,.45);sun.position.set(2,4,3);this.scene.add(sun);
    this.grid=new THREE.GridHelper(20000,200,0xc4c9cf,0xdde1e5);this.grid.position.y=-3;this.scene.add(this.grid);
    this.axes=this.makeAxes(20000);this.scene.add(this.axes);
    this.blocks=new THREE.Group();this.geo=new THREE.Group();this.scene.add(this.blocks,this.geo);this.pending=false;
    this.cam=new CameraController(c,()=>this.render());
    new ResizeObserver(()=>this.resize()).observe(host);this.resize();
  }
  makeAxes(L){const g=new THREE.Group();
    for(const[x,y,z,color]of AXES)for(const sign of[1,-1]){
      const geo=new THREE.BufferGeometry().setFromPoints(Array.from({length:81},(_,i)=>new THREE.Vector3(x,y,z).multiplyScalar(sign*L*i/80)));
      const mat=sign>0?new THREE.LineBasicMaterial({color}):new THREE.LineDashedMaterial({color,dashSize:40,gapSize:40});
      const l=new THREE.Line(geo,mat);if(sign<0)l.computeLineDistances();g.add(l)}
    return g}
  resize(){const w=this.host.clientWidth,h=this.host.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h,false);this.cam.resize(w,h)}
  sync(data,selection){
    const s=data.settings;this.grid.visible=s.grid;this.axes.visible=s.axes;
    for(const o of[...this.blocks.children]){o.traverse(n=>{n.geometry?.dispose();n.material?.dispose()});this.blocks.remove(o)}
    for(const b of data.blocks){
      const geo=new THREE.BoxGeometry(b.w,b.h,b.d),sel=selection.has(b.id);
      const mesh=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color:sel?0x9cc4f0:0xd9b98a,transparent:s.xray,opacity:s.xray?.35:1,depthWrite:!s.xray,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}));
      mesh.position.set(b.x+b.w/2,b.y+b.h/2,b.z+b.d/2);mesh.userData.id=b.id;mesh.visible=!b.hidden;
      if(s.edges||sel)mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo),new THREE.LineBasicMaterial({color:sel?0x1457b8:0x2b2b2b})));
      this.blocks.add(mesh)}
    this.syncGeo(data,selection);
    this.corners=data.blocks.filter(b=>!b.hidden).flatMap(b=>[0,1,2,3,4,5,6,7].map(i=>new THREE.Vector3(b.x+(i&1?b.w:0),b.y+(i&2?b.h:0),b.z+(i&4?b.d:0))));
    for(const q of data.geo.dims??[]){const a=new THREE.Vector3(...q.a),b=new THREE.Vector3(...q.b);
      this.geo.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]),new THREE.LineBasicMaterial({color:0x1457b8,depthTest:false})));
      const c=document.createElement("canvas");c.width=256;c.height=64;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(40,8,176,48);x.fillStyle="#111";x.font="32px sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText(Math.round(a.distanceTo(b))+" мм",128,32);
      const l=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false,sizeAttenuation:false}));l.scale.set(.14,.035,1);l.position.copy(a).lerp(b,.5);this.geo.add(l)}
    this.render();
  }
  syncGeo(data,selection){const g=data.geo,s=data.settings;
    for(const o of[...this.geo.children]){if(!o.isSprite)o.geometry.dispose();o.material.map?.dispose();o.material.dispose();this.geo.remove(o)}
    for(const f of faces(g))this.geo.add(new THREE.Mesh(new THREE.BufferGeometry().setFromPoints(triangles(g,f)),new THREE.MeshBasicMaterial({color:selection.has("f:"+f.key)?0x9cc4f0:0xe6e2da,side:THREE.DoubleSide,transparent:s.xray,opacity:s.xray?.35:1,depthWrite:!s.xray,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})));
    for(const q of g.guides??[]){const p=new THREE.Vector3(...q.p),d=q.d&&new THREE.Vector3(...q.d),m=new THREE.LineDashedMaterial({color:0x6a3fb5,dashSize:30,gapSize:20});const pts=d?Array.from({length:81},(_,i)=>p.clone().addScaledVector(d,(i-40)*250)):[p.clone().setX(p.x-25),p.clone().setX(p.x+25),p,p.clone().setY(p.y-25),p.clone().setY(p.y+25)];const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),m);l.computeLineDistances();this.geo.add(l)}
    for(const[id,e]of Object.entries(g.e))if(!e.soft||selection.has("e:"+id))this.geo.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([pt(g,e.a),pt(g,e.b)]),new THREE.LineBasicMaterial({color:selection.has("e:"+id)?0x1457ff:0x222222})));
  }
  bounds(ids){const box=new THREE.Box3();this.blocks.updateMatrixWorld(true);for(const m of this.blocks.children)if(!ids?.size||ids.has(m.userData.id))box.expandByObject(m);if(!ids?.size||[...ids].some(i=>typeof i==="string"))box.expandByObject(this.geo);return box}
  ndc(e){const r=this.canvas.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2}}
  pick(e){const ray=new THREE.Raycaster();ray.setFromCamera(this.ndc(e),this.cam.camera);return ray.intersectObjects(this.blocks.children.filter(m=>m.visible),false)[0]?.object.userData.id??null}
  render(){if(this.pending||!this.cam)return;this.pending=true;requestAnimationFrame(()=>{this.pending=false;this.renderer.render(this.scene,this.cam.camera)})}
}
