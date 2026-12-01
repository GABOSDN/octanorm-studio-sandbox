// Generado desde OctanormEngine.html. No editar directamente.
'use strict';
var OctanormEngine = (() => {
  const SIDES = ['N','E','S','W'], TYPES = ['P','F','A','B','B+F'];
  const clone = x => JSON.parse(JSON.stringify(x));
  const snap = n => Math.round(n * 2) / 2;
  const near = (a,b) => Math.abs(a-b) < 1e-6;
  function modules(m, reverse=false) {
    if (!Number.isFinite(m) || m <= 0 || !near(m*2,Math.round(m*2))) throw Error('Las medidas deben ser múltiplos positivos de 0.5 m.');
    const n=Math.floor(m), a=Array(n).fill(1);
    if (m!==n) a.splice(Math.floor(n/2),0,0.5);
    // 1.5 m conserva el módulo entero primero.
    if (m===1.5) a.splice(0,a.length,1,0.5);
    return reverse ? a.reverse() : a;
  }
  const tidy=n=>Math.round(n*1e8)/1e8;
  function frame(s) {
    const p=s.estructuraMeta,base=p.baseRotacion??(p.rotacion===90?90:0),swapped=base===90;
    return {x:p.x,y:p.y,w:swapped?s.fondoM:s.anchoM,h:swapped?s.anchoM:s.fondoM,angle:p.rotacion-base};
  }
  function turn(p,angle){const r=angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r);return {x:tidy(p.x*c-p.y*s),y:tidy(p.x*s+p.y*c)};}
  function toWorld(s,p){const b=frame(s),r=turn({x:p.x-b.w/2,y:p.y-b.h/2},b.angle);return {x:tidy(b.x+b.w/2+r.x),y:tidy(b.y+b.h/2+r.y)};}
  function toLocal(s,p){const b=frame(s),r=turn({x:p.x-b.x-b.w/2,y:p.y-b.y-b.h/2},-b.angle);return {x:tidy(r.x+b.w/2),y:tidy(r.y+b.h/2)};}
  function corners(s){const b=frame(s);return [{x:0,y:0},{x:b.w,y:0},{x:b.w,y:b.h},{x:0,y:b.h}].map(p=>toWorld(s,p));}
  function bounds(s){const pts=corners(s),xs=pts.map(p=>p.x),ys=pts.map(p=>p.y),x=Math.min(...xs),y=Math.min(...ys);return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y};}
  function active(s) { return s.estructura===true; }
  function make(ubi,x,y,w,h,extra={}) {
    return {ubi,estado:'Disponible',nombreComercial:'',categoria:'Cacao',tipo:'Stand',tamano:`${w}X${h}`,anchoM:w,fondoM:h,frentes:'4 FRENTES',friso:'',estructura:true,estructuraMeta:{x,y,rotacion:0},octanorm:{sides:{},internal:[],reverse:{}},...extra};
  }
  function reset(s) {
    const b=frame(s); s.octanorm={sides:{},internal:[],reverse:{}};
    for(const side of SIDES) s.octanorm.sides[side]=modules(side==='N'||side==='S'?b.w:b.h).map(len=>({len,type:'F'}));
  }
  function edge(s,side,offset,len,type,index) {
    const b=frame(s), horizontal=side==='N'||side==='S';
    const x=horizontal?offset:(side==='E'?b.w:0),y=horizontal?(side==='S'?b.h:0):offset;
    const a=toWorld(s,{x,y}),z=toWorld(s,{x:x+(horizontal?len:0),y:y+(horizontal?0:len)});
    return {s,side,index,len,type,x1:a.x,y1:a.y,x2:z.x,y2:z.y,horizontal:near(a.y,z.y)};
  }
  function edges(stands) {
    const result=[];
    for(const s of stands) if(active(s)) {
      for(const side of SIDES) {
        let at=0; (s.octanorm.sides[side]||[]).forEach((m,i)=>{result.push(edge(s,side,at,m.len,m.type,i));at+=m.len;});
      }
      (s.octanorm.internal||[]).forEach((m,i)=>result.push(internalEdge(s,m,i)));
    }
    return result;
  }
  function internalEdge(s,m,index,side='I'){const a=toWorld(s,{x:m.x1,y:m.y1}),b=toWorld(s,{x:m.x2,y:m.y2});return {s,side,index,type:m.type,len:Math.hypot(b.x-a.x,b.y-a.y),x1:a.x,y1:a.y,x2:b.x,y2:b.y,horizontal:near(a.y,b.y)};}
  function lineBasis(e){const len=Math.hypot(e.x2-e.x1,e.y2-e.y1);let ux=(e.x2-e.x1)/len,uy=(e.y2-e.y1)/len;if(ux< -1e-7||(Math.abs(ux)<1e-7&&uy<0)){ux=-ux;uy=-uy;}if(Math.abs(ux)<1e-7)ux=0;if(Math.abs(uy)<1e-7)uy=0;return {ux,uy,d:-uy*e.x1+ux*e.y1};}
  function overlap(a,b) {
    const len=Math.hypot(a.x2-a.x1,a.y2-a.y1);if(len<1e-7)return 0;
    const ux=(a.x2-a.x1)/len,uy=(a.y2-a.y1)/len;
    if(Math.abs((b.x1-a.x1)*uy-(b.y1-a.y1)*ux)>1e-6||Math.abs((b.x2-a.x1)*uy-(b.y2-a.y1)*ux)>1e-6)return 0;
    const t1=(b.x1-a.x1)*ux+(b.y1-a.y1)*uy,t2=(b.x2-a.x1)*ux+(b.y2-a.y1)*uy;
    const shared=Math.min(len,Math.max(t1,t2))-Math.max(0,Math.min(t1,t2));return shared>1e-6?shared:0;
  }
  function splitAt(s,side,point) {
    if(side==='I') return;
    const arr=s.octanorm.sides[side]; let at=0;
    for(let i=0;i<arr.length;i++) {const end=at+arr[i].len;
      if(point>at+1e-6&&point<end-1e-6) {const m=arr[i],length=n=>near(n,snap(n))?snap(n):tidy(n);arr.splice(i,1,{len:length(point-at),type:m.type},{len:length(end-point),type:m.type});return;}
      at=end;
    }
  }
  function paint(stands,target,type) {
    if(!TYPES.includes(type)) throw Error('Segmento desconocido.');
    if(target.side==='I') {target.s.octanorm.internal[target.index].type=type;return;}
    // Divide la contraparte en los mismos extremos físicos antes de aplicar.
    for(const e of edges(stands)) if(e.side!=='I'&&overlap(target,e)>0) {
      const a=toLocal(e.s,{x:target.x1,y:target.y1}),b=toLocal(e.s,{x:target.x2,y:target.y2}),h=e.side==='N'||e.side==='S';
      splitAt(e.s,e.side,h?a.x:a.y);splitAt(e.s,e.side,h?b.x:b.y);
    }
    for(const e of edges(stands)) if(e.side!=='I'&&overlap(target,e)>0) e.s.octanorm.sides[e.side][e.index].type=type;
    fronts(stands);
  }
  function physical(stands) {
    const groups=[], priority={A:0,F:1,B:2,'B+F':3,P:4};
    for(const e of edges(stands)) {
      const basis=lineBasis(e);let group=groups.find(g=>Math.abs(g.basis.ux-basis.ux)<1e-6&&Math.abs(g.basis.uy-basis.uy)<1e-6&&Math.abs(g.basis.d-basis.d)<1e-5);
      if(!group){group={basis,list:[]};groups.push(group);}group.list.push(e);
    }
    const out=[];
    for(const {list} of groups) {
      const {ux,uy,d}=lineBasis(list[0]),project=(x,y)=>x*ux+y*uy;
      const raw=list.flatMap(e=>[project(e.x1,e.y1),project(e.x2,e.y2)]).sort((a,b)=>a-b),cuts=raw.filter((n,i)=>i===0||!near(n,raw[i-1]));
      for(let i=1;i<cuts.length;i++) {
        const lo=cuts[i-1],hi=cuts[i], mid=(lo+hi)/2;
        const owners=list.filter(e=>{const a=project(e.x1,e.y1),b=project(e.x2,e.y2);return mid>Math.min(a,b)-1e-6&&mid<Math.max(a,b)+1e-6;});
        if(!owners.length)continue;
        const e=owners.slice().sort((a,b)=>priority[b.type]-priority[a.type])[0];
        out.push({...e,len:near(hi-lo,snap(hi-lo))?snap(hi-lo):tidy(hi-lo),x1:tidy(lo*ux-d*uy),y1:tidy(lo*uy+d*ux),x2:tidy(hi*ux-d*uy),y2:tidy(hi*uy+d*ux),owners,conflict:new Set(owners.map(o=>o.type)).size>1});
      }
    }
    return out;
  }
  function standard(stands,selected=stands.map(s=>s.ubi)) {
    const ids=new Set(selected);
    stands.filter(s=>ids.has(s.ubi)).forEach(reset);
    // Las juntas parten también en límites de stands parcialmente contiguos.
    for(const e of edges(stands).filter(e=>ids.has(e.s.ubi)&&e.side!=='I')) {
      const neighbor=edges(stands).filter(o=>o.s!==e.s&&o.side!=='I'&&overlap(e,o)>0);
      for(const n of neighbor) {const a=toLocal(e.s,{x:n.x1,y:n.y1}),b=toLocal(e.s,{x:n.x2,y:n.y2}),h=e.side==='N'||e.side==='S';splitAt(e.s,e.side,h?a.x:a.y);splitAt(e.s,e.side,h?b.x:b.y);}
    }
    for(const e of edges(stands).filter(e=>ids.has(e.s.ubi)&&e.side!=='I')) {
      const shared=edges(stands).some(o=>o.s!==e.s&&o.side!=='I'&&overlap(e,o)>0);
      paint(stands,e,shared?'P':'F');
    }
    fronts(stands);
  }
  function fronts(stands) {
    for(const s of stands) {const n=active(s)?SIDES.filter(side=>(s.octanorm.sides[side]||[]).some(m=>m.type!=='P')).length:4;s.frentes=`${n} ${n===1?'FRENTE':'FRENTES'}`;}
  }
  function metrado(stands) {
    const r={panel1:0,panel05:0,barra1:0,barra05:0,frisoM:0,parantes:0,conflictos:0},posts=new Set();
    for(const e of physical(stands)) {
      if(e.conflict)r.conflictos++;
      if(e.type==='A')continue;
      if(e.type==='P'||e.type.startsWith('B')) {const prefix=e.type==='P'?'panel':'barra';r[prefix+'1']+=Math.floor(e.len+1e-6);if(e.len%1>0.1)r[prefix+'05']++;}
      if(e.type==='F'||e.type==='B+F')r.frisoM+=e.len;
      for(let at=0;at<e.len+1e-6;at+=Math.min(1,e.len)){const t=at/e.len;posts.add(`${Math.round((e.x1+(e.x2-e.x1)*t)*1e5)},${Math.round((e.y1+(e.y2-e.y1)*t)*1e5)}`);}
    }
    r.parantes=posts.size;return r;
  }
  function internalGrid(s,step=.5) {
    const b=frame(s),out=[];
    for(let x=step;x<b.w-1e-6;x+=step) for(let y=0;y<b.h;y+=step)out.push({x1:x,y1:y,x2:x,y2:Math.min(y+step,b.h),type:'A'});
    for(let y=step;y<b.h-1e-6;y+=step) for(let x=0;x<b.w;x+=step)out.push({x1:x,y1:y,x2:Math.min(x+step,b.w),y2:y,type:'A'});
    return out;
  }
  function validate(input) {
    if(!Array.isArray(input)||input.length>2000)throw Error('stands.json debe ser una lista de hasta 2000 stands.');
    const ids=new Set(),result=clone(input);
    for(const s of result) {
      if(!s||typeof s.ubi!=='string'||!s.ubi.trim()||ids.has(s.ubi))throw Error('Cada ubi debe ser un texto único.');ids.add(s.ubi);
      for(const k of ['estado','nombreComercial','categoria','tipo','tamano','frentes','friso'])if(typeof s[k]!=='string')throw Error(`${s.ubi}: falta el texto ${k}.`);
      modules(s.anchoM);modules(s.fondoM);
      if(s.anchoM>100||s.fondoM>100)throw Error('Dimensión máxima del sandbox: 100 m.');
      if(typeof s.estructura!=='boolean')throw Error(`${s.ubi}: estructura debe ser booleano.`);
      const p=s.estructuraMeta;
      if(!p||![p.x,p.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=1000)||!Number.isFinite(p.rotacion)||Math.abs(p.rotacion)>3600||(p.baseRotacion!==undefined&&![0,90].includes(p.baseRotacion)))throw Error(`${s.ubi}: estructuraMeta requiere x/y en metros y un ángulo finito.`);
      if(!s.octanorm||!s.octanorm.sides)reset(s);
      const b=frame(s);
      for(const side of SIDES) {
        const a=s.octanorm.sides[side];
        if(!Array.isArray(a)||a.some(m=>![.5,1].some(len=>near(len,m.len))||!TYPES.includes(m.type))||!near(a.reduce((n,m)=>n+m.len,0),side==='N'||side==='S'?b.w:b.h))throw Error(`${s.ubi}: modulación inválida en ${side}.`);
      }
      s.octanorm.internal ||= [];s.octanorm.reverse ||= {};
      for(const m of s.octanorm.internal) {
        if(!TYPES.includes(m.type)||![m.x1,m.y1,m.x2,m.y2].every(n=>Number.isFinite(n)&&near(n,snap(n)))||m.x1<0||m.y1<0||m.x2>b.w||m.y2>b.h||m.x2<m.x1||m.y2<m.y1||!([.5,1].some(n=>near(n,Math.abs(m.x2-m.x1)+Math.abs(m.y2-m.y1))))||(!near(m.x1,m.x2)&&!near(m.y1,m.y2)))throw Error(`${s.ubi}: tabique interno inválido.`);
      }
    }
    if(physical(result).some(e=>e.conflict))throw Error('El JSON tiene bordes compartidos contradictorios. Corríjalos antes de importar.');
    return result;
  }
  function intersectsRect(a,b) {return a.x<b.x+b.w-1e-6&&a.x+a.w>b.x+1e-6&&a.y<b.y+b.h-1e-6&&a.y+a.h>b.y+1e-6;}
  function pointIn(p,poly) {let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)yes=!yes;}return yes;}
  function polygonHit(rect,poly) {
    const corners=[{x:rect.x,y:rect.y},{x:rect.x+rect.w,y:rect.y},{x:rect.x+rect.w,y:rect.y+rect.h},{x:rect.x,y:rect.y+rect.h}];
    if(corners.some(p=>pointIn(p,poly))||poly.some(p=>p.x>rect.x&&p.x<rect.x+rect.w&&p.y>rect.y&&p.y<rect.y+rect.h))return true;
    const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    for(let i=0;i<4;i++)for(let j=0;j<poly.length;j++){const a=corners[i],b=corners[(i+1)%4],c=poly[j],d=poly[(j+1)%poly.length];if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)return true;}return false;
  }
  function collisions(stands,obstacles) {
    const out=[];
    stands.forEach((s,i)=>{const a=corners(s);for(const t of stands.slice(i+1))if(polygonsHit(a,corners(t)))out.push(`${s.ubi} / ${t.ubi}`);for(const o of obstacles)if(polygonsHit(a,o.points))out.push(`${s.ubi} / ${o.name}`);});return out;
  }
  function demo() {
    const names=['Cooperativa Pangoa','Cacao del VRAEM','Chocolate Amazónico','Mishky Cacao','Kakao Perú','Cacao de Origen','Chocolates Quma','Valle del Cacao'];
    const list=names.map((name,i)=>make(`S-${[102,103,108,109,110,111,112,113][i]}`,2,3+i*3,2,3,{estado:'Ocupado',nombreComercial:name}));
    for(let i=0;i<4;i++)list.push(make(`S-${104+i}`,9+(i%2)*3,8+Math.floor(i/2)*2,3,2));
    for(let i=0;i<4;i++)list.push(make(`C-${201+i}`,8+i*2.5,19,2.5,2,{estado:i===0?'Bloqueado Ventas':'Disponible',nombreComercial:i===0?'Reserva Asociación':''}));
    list.push(make('G-301',23,5,5,3,{categoria:'Gastronomía',nombreComercial:'Sabores del Cacao',estado:'Ocupado'}));
    list.push(make('I-401',21,16,7,6,{tipo:'Isla',categoria:'Institucional',estructura:false,estado:'Reservado Institucional',nombreComercial:'Ministerio de Desarrollo Agrario'}));
    list.forEach(reset);standard(list);
    const gastro=list.find(s=>s.ubi==='G-301');for(const e of edges([gastro]).filter(e=>e.side==='S'))paint(list,e,e.index%2?'B':'B+F');
    return list;
  }
  function polygonsHit(a,b){
    const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    const strict=(p,poly)=>!poly.some((q,i)=>{const z=poly[(i+1)%poly.length];return Math.abs(cross(q,z,p))<1e-7&&p.x>=Math.min(q.x,z.x)-1e-7&&p.x<=Math.max(q.x,z.x)+1e-7&&p.y>=Math.min(q.y,z.y)-1e-7&&p.y<=Math.max(q.y,z.y)+1e-7;})&&pointIn(p,poly);
    if(a.some(p=>strict(p,b))||b.some(p=>strict(p,a)))return true;
    const opposite=(u,v)=>u>1e-6&&v< -1e-6||u< -1e-6&&v>1e-6;
    for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){const p=a[i],q=a[(i+1)%a.length],r=b[j],s=b[(j+1)%b.length];if(opposite(cross(p,q,r),cross(p,q,s))&&opposite(cross(r,s,p),cross(r,s,q)))return true;}
    const center=poly=>({x:poly.reduce((n,p)=>n+p.x,0)/poly.length,y:poly.reduce((n,p)=>n+p.y,0)/poly.length}),ca=center(a),cb=center(b),inside=(poly,c)=>poly.map(p=>({x:p.x+(c.x-p.x)*1e-5,y:p.y+(c.y-p.y)*1e-5}));return [ca,cb,...inside(a,ca),...inside(b,cb)].some(p=>strict(p,a)&&strict(p,b));
  }
  function polygonError(points){
    if(points.length<3)return 'Marca al menos tres vértices.';
    if(points.some((p,i)=>points.some((q,j)=>i!==j&&Math.hypot(p.x-q.x,p.y-q.y)<1e-6)))return 'Hay vértices repetidos. Deshaz el último punto.';
    const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){if(j===i+1||(i===0&&j===points.length-1))continue;const a=points[i],b=points[(i+1)%points.length],c=points[j],d=points[(j+1)%points.length];const on=(p,a,b)=>Math.abs(cross(a,b,p))<1e-8&&p.x>=Math.min(a.x,b.x)-1e-8&&p.x<=Math.max(a.x,b.x)+1e-8&&p.y>=Math.min(a.y,b.y)-1e-8&&p.y<=Math.max(a.y,b.y)+1e-8;if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0||on(c,a,b)||on(d,a,b)||on(a,c,d)||on(b,c,d))return 'Los lados del polígono se cruzan. Deshaz el último punto.';}
    const area=Math.abs(points.reduce((n,p,i)=>{const q=points[(i+1)%points.length];return n+p.x*q.y-q.x*p.y;},0))/2;return area<1e-5?'El polígono debe tener superficie.':'';
  }
  return {SIDES,TYPES,clone,snap,near,tidy,modules,frame,turn,toWorld,toLocal,corners,bounds,internalEdge,active,make,reset,edges,overlap,paint,physical,standard,fronts,metrado,internalGrid,validate,collisions,demo,intersectsRect,polygonsHit,polygonError};
})();
if(typeof module!=='undefined')module.exports=OctanormEngine;
