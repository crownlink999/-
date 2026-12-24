// Всё в миллиметрах: 1 единица Three.js = 1 мм.
export const fmt=(v,prec=0)=>`${(+v).toFixed(prec).replace(".",",")} мм`;
export const snap=(v,step)=>step>0?Math.round(v/step)*step:v;
// Разбор поля «Измерения»: 800 | 800;520 | 800,520 | 800 520 | 80см | 0.8м | *5 | /4
// Запятая разделяет значения (как в спецификации), дробная часть пишется через точку.
export function parseVCB(text){
  const s=String(text).trim().toLowerCase();if(!s)return null;
  const a=s.match(/^([*x×/])\s*(\d+)$|^(\d+)\s*([*x×])$/);
  if(a){const n=+(a[2]??a[3]),op=(a[1]??a[4])==="/"?"divide":"multiply";return n>0?{type:"array",op,count:n}:null}
  const k={"":1,"мм":1,mm:1,"см":10,cm:10,"м":1000,m:1000};
  const values=[];
  for(const p of s.split(/\s*[,;]\s*|\s+/)){const m=p.match(/^(-?\d+(?:\.\d+)?)(мм|mm|см|cm|м|m)?$/);if(!m)return null;values.push(+m[1]*k[m[2]??""])}
  return{type:"values",values};
}
