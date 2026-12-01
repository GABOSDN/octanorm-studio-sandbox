const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'OctanormEngine.html'),'utf8').replace(/^<script>\s*/,'').replace(/<\/script>\s*$/,'');
const sandbox={module:{exports:{}}};vm.runInNewContext(source,sandbox);const E=sandbox.module.exports;
const plain=x=>JSON.parse(JSON.stringify(x));
test('modulación obligatoria completa y orden reversible',()=>{
  for(const [m,expect]of [[.5,[.5]],[1,[1]],[1.5,[1,.5]],[2.5,[1,.5,1]],[3,[1,1,1]],[3.5,[1,.5,1,1]],[4.5,[1,1,.5,1,1]],[6,[1,1,1,1,1,1]]])assert.deepEqual(plain(E.modules(m)),expect);
  assert.deepEqual(plain(E.modules(3.5,true)),[1,1,.5,1]);assert.throws(()=>E.modules(2.3));
});
function pair(){const a=E.make('A',0,0,3,2),b=E.make('B',3,0,3,2),all=[a,b];all.forEach(E.reset);E.standard(all);return all;}
test('junta física única, frentes y metrado sin duplicar',()=>{
 const all=pair(),m=E.metrado(all);assert.equal(m.panel1,2);assert.equal(m.panel05,0);assert.equal(m.frisoM,16);assert.equal(m.conflictos,0);assert.equal(all[0].frentes,'3 FRENTES');assert.equal(all[1].frentes,'3 FRENTES');
});
test('pintura A, B y B+F propaga el mismo tramo al vecino',()=>{
 const all=pair();for(const type of ['A','B','B+F','F','P']){
 const e=E.edges(all).find(e=>e.s.ubi==='A'&&e.side==='E');E.paint(all,e,type);
 assert.equal(all[0].octanorm.sides.E[0].type,type);assert.equal(all[1].octanorm.sides.W[0].type,type);assert.equal(E.metrado(all).conflictos,0);
 }assert.doesNotThrow(()=>E.validate(all));
});
test('junta parcial y módulos desalineados conservan longitud y sincronía',()=>{
 const a=E.make('A',0,0,3,2),b=E.make('B',0,2,2.5,2),all=[a,b];all.forEach(E.reset);E.standard(all);
 const joints=E.physical(all).filter(e=>e.owners.length===2);assert.equal(joints.reduce((n,e)=>n+e.len,0),2.5);assert.equal(E.metrado(all).conflictos,0);assert.doesNotThrow(()=>E.validate(all));
 const e=E.edges(all).find(e=>e.s===b&&e.side==='N');E.paint(all,e,'A');assert.equal(E.metrado(all).conflictos,0);
});
test('islas solo piso no suman piezas; retícula interna sí',()=>{
 const s=E.make('I',0,0,4,4,{tipo:'Isla',estructura:false});E.reset(s);assert.equal(E.metrado([s]).frisoM,0);
 s.estructura=true;s.octanorm.internal=E.internalGrid(s,1);const module=s.octanorm.internal[0];module.type='B+F';const m=E.metrado([s]);assert.equal(m.barra1,1);assert.equal(m.frisoM,17);assert.doesNotThrow(()=>E.validate([s]));
});
test('validación rechaza duplicados, puertas, geometría y contradicciones',()=>{
 const all=pair();assert.throws(()=>E.validate([all[0],all[0]]));all[0].octanorm.sides.N[0].type='Puerta';assert.throws(()=>E.validate(all));
 const good=pair();good[1].octanorm.sides.W[0].type='A';assert.throws(()=>E.validate(good));
 const bad=pair();bad[0].estructuraMeta.x=Infinity;assert.throws(()=>E.validate(bad));
});
test('geometría a 30/45/90 grados: medidas, módulos, juntas y pintura',()=>{
 for(const angle of [30,45,90,135,-30]){
   const a=E.make('A',10,10,3,2,{estructuraMeta:{x:10,y:10,rotacion:angle,baseRotacion:0}}),shift=E.turn({x:3,y:0},angle),b=E.make('B',10+shift.x,10+shift.y,3,2,{estructuraMeta:{x:10+shift.x,y:10+shift.y,rotacion:angle,baseRotacion:0}}),all=[a,b];
   all.forEach(E.reset);E.standard(all);assert.doesNotThrow(()=>E.validate(all));
   const m=E.metrado(all);assert.equal(m.panel1,2,`paneles a ${angle}`);assert.equal(m.panel05,0);assert.equal(m.frisoM,16);assert.equal(m.conflictos,0);assert.equal(E.collisions(all,[]).length,0,`contacto a ${angle}`);
   const seam=E.edges(all).find(e=>e.s===a&&e.side==='E');E.paint(all,seam,'B+F');assert.equal(E.metrado(all).barra1,1);assert.equal(b.octanorm.sides.W[0].type,'B+F');assert.doesNotThrow(()=>E.validate(all));
   const local={x:.5,y:1},world=E.toWorld(a,local),back=E.toLocal(a,world);assert.ok(Math.abs(back.x-local.x)<1e-6&&Math.abs(back.y-local.y)<1e-6);
 }
});
test('colisiones usan el rectángulo girado y no su caja envolvente',()=>{
 const a=E.make('A',5,5,4,1,{estructuraMeta:{x:5,y:5,rotacion:45,baseRotacion:0}});E.reset(a);
 const corner={name:'Fuera',points:[{x:5.3,y:3.8},{x:5.5,y:3.8},{x:5.5,y:4},{x:5.3,y:4}]};assert.equal(E.collisions([a],[corner]).length,0);
 const middle={name:'Dentro',points:[{x:6.9,y:5.4},{x:7.1,y:5.4},{x:7.1,y:5.6},{x:6.9,y:5.6}]};assert.equal(E.collisions([a],[middle]).length,1);
});
test('polígonos rechazan cruces, repeticiones y área cero',()=>{
 assert.ok(E.polygonError([{x:0,y:0},{x:2,y:2},{x:0,y:2},{x:2,y:0}]));assert.ok(E.polygonError([{x:0,y:0},{x:1,y:0},{x:2,y:0}]));assert.equal(E.polygonError([{x:0,y:0},{x:2,y:0},{x:1,y:1},{x:0,y:2}]),'');
});
test('colisiones poligonales, solapamiento y contacto permitido',()=>{
 const all=pair();assert.equal(E.collisions(all,[]).length,0);all[1].estructuraMeta.x=2.5;assert.equal(E.collisions(all,[]).length,1);
 const obstacle={name:'Columna',points:[{x:1,y:1},{x:1.5,y:1},{x:1.5,y:1.5},{x:1,y:1.5}]};assert.ok(E.collisions(all,[obstacle]).some(x=>x.includes('Columna')));
});
test('maqueta es válida, códigos únicos, giro vertical y caso 2.5 m',()=>{
 const demo=E.demo();assert.equal(new Set(demo.map(s=>s.ubi)).size,demo.length);assert.doesNotThrow(()=>E.validate(demo));assert.equal(E.metrado(demo).conflictos,0);
 assert.deepEqual(plain(demo.find(s=>s.ubi==='C-201').octanorm.sides.N.map(m=>m.len)),[1,.5,1]);assert.ok(demo.find(s=>s.ubi==='I-401').estructura===false);
});
test('preview contiene todas las dependencias y JS propio compila',()=>{
 const html=fs.readFileSync(path.join(__dirname,'preview-sandbox.html'),'utf8');assert.ok(!html.includes('<?!='));assert.ok(!/<script[^>]+src=/.test(html));const {JSDOM}=require('jsdom'),dom=new JSDOM(html);assert.ok(!dom.window.document.querySelector('input[type="checkbox"],label'));dom.window.close();
 for(const name of ['OctanormEngine','CanvasPlano','OpsEditor']){const code=fs.readFileSync(path.join(__dirname,name+'.html'),'utf8').replace(/^<script>\s*/,'').replace(/<\/script>\s*$/,'');assert.doesNotThrow(()=>new vm.Script(code));assert.ok(!/\p{Extended_Pictographic}/u.test(code));}
});
