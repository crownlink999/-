// Камера: орбита вокруг точки target, панорама, зум к курсору, стандартные виды, перспектива/параллельная проекция.
import * as THREE from "three";
const PI=Math.PI,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
// yaw: поворот вокруг Y (0 = смотрим спереди, вдоль -Z), pitch: вверх/вниз
const PRESET={front:[0,0],back:[PI,0],left:[-PI/2,0],right:[PI/2,0],top:[0,PI/2],bottom:[0,-PI/2],iso:[PI/4,Math.atan(Math.SQRT1_2)]};
export class CameraController{
  constructor(dom,onChange){
    this.dom=dom;this.onChange=onChange;this.target=new THREE.Vector3(500,400,300);this.yaw=PI/6;this.pitch=0.42;this.distance=4000;this.fov=35;this.ortho=false;
    this.persp=new THREE.PerspectiveCamera(this.fov,1,5,400000);this.orthoCam=new THREE.OrthographicCamera(-1,1,1,-1,-200000,400000);this.aspect=1;this.update();
  }
  get camera(){return this.ortho?this.orthoCam:this.persp}
  /** половина высоты кадра в мм на расстоянии до target */
  get halfHeight(){return this.distance*Math.tan(this.fov*PI/360)}
  basis(){const cy=Math.cos(this.yaw),sy=Math.sin(this.yaw),cp=Math.cos(this.pitch),sp=Math.sin(this.pitch);
    return{dir:new THREE.Vector3(sy*cp,sp,cy*cp),right:new THREE.Vector3(cy,0,-sy),up:new THREE.Vector3(-sy*sp,cp,-cy*sp)}}
  update(){
    const{dir,up}=this.basis(),h=this.halfHeight,w=h*this.aspect;
    Object.assign(this.orthoCam,{left:-w,right:w,top:h,bottom:-h});
    this.persp.fov=this.fov;this.persp.aspect=this.aspect;this.persp.near=Math.max(1,this.distance/1000);
    for(const c of[this.persp,this.orthoCam]){c.position.copy(this.target).addScaledVector(dir,this.distance);c.up.copy(up);c.lookAt(this.target);c.updateProjectionMatrix();c.updateMatrixWorld()}
    this.onChange?.();
  }
  resize(w,h){this.aspect=w/Math.max(1,h);this.update()}
  orbit(dx,dy){this.yaw-=dx*.006;this.pitch=clamp(this.pitch+dy*.006,-PI/2,PI/2);this.update()}
  pan(dx,dy){const{right,up}=this.basis(),k=2*this.halfHeight/this.dom.clientHeight;this.target.addScaledVector(right,-dx*k).addScaledVector(up,dy*k);this.update()}
  /** factor<1 приближает; ndc {x,y} это точка под курсором, она остаётся на месте */
  zoom(factor,ndc){const d=clamp(this.distance*factor,20,200000),k=1-d/this.distance;
    if(ndc){const{right,up}=this.basis(),h=this.halfHeight;this.target.addScaledVector(right,ndc.x*h*this.aspect*k).addScaledVector(up,ndc.y*h*k)}
    this.distance=d;this.update()}
  view(name){[this.yaw,this.pitch]=PRESET[name];this.update()}
  setOrtho(v){this.ortho=v;this.update()}
  setFov(deg){const h=this.halfHeight;this.fov=clamp(deg,5,100);this.distance=h/Math.tan(this.fov*PI/360);this.update()}
  extents(box){
    if(box.isEmpty())box=new THREE.Box3(new THREE.Vector3(0,0,0),new THREE.Vector3(2000,2000,2000));
    const c=box.getCenter(new THREE.Vector3()),{dir,right,up}=this.basis(),t=Math.tan(this.fov*PI/360);
    let need=100;
    for(let i=0;i<8;i++){const p=new THREE.Vector3(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z).sub(c);
      const near=this.ortho?0:p.dot(dir);
      need=Math.max(need,Math.abs(p.dot(up))/t+near,Math.abs(p.dot(right))/(t*this.aspect)+near)}
    this.target.copy(c);this.distance=need*1.12;this.update();
  }
  /** увеличить область экрана (в пикселях относительно canvas) */
  window(x0,y0,x1,y1){const W=this.dom.clientWidth,H=this.dom.clientHeight,w=Math.abs(x1-x0),h=Math.abs(y1-y0);if(w<8||h<8)return;
    const{right,up}=this.basis(),hh=this.halfHeight,nx=(x0+x1)/W-1,ny=1-(y0+y1)/H;
    this.target.addScaledVector(right,nx*hh*this.aspect).addScaledVector(up,ny*hh);this.distance*=Math.max(w/W,h/H);this.update()}
}
