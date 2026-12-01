const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {JSDOM}=require('jsdom');
async function setup(){
 const html=fs.readFileSync(path.join(__dirname,'Index.html'),'utf8').replace(/<\?!=[^?]*\?>/g,'');
 const dom=new JSDOM(html,{url:'https://sandbox.local/',runScripts:'outside-only',pretendToBeVisual:true}),ctx=dom.getInternalVMContext();
 dom.window.ResizeObserver=class{observe(){}};dom.window.URL.createObjectURL=()=> 'blob:mock';dom.window.URL.revokeObjectURL=()=>{};
 dom.window.SVGElement.prototype.createSVGPoint=function(){return {x:0,y:0,matrixTransform(){return {x:this.x,y:this.y};}};};dom.window.SVGElement.prototype.getScreenCTM=()=>({inverse:()=>({})});dom.window.SVGElement.prototype.setPointerCapture=()=>{};
 dom.window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};dom.window.HTMLDialogElement.prototype.close=function(){this.open=false;};
 for(const name of ['IconsSandbox','VendorPdfLib','OctanormEngine','CanvasPlano','OpsEditor']){const code=fs.readFileSync(path.join(__dirname,name+'.html'),'utf8').replace(/^<script>\s*/,'').replace(/<\/script>\s*$/,'');vm.runInContext(code,ctx,{filename:name});}
 await new Promise(resolve=>setImmediate(resolve));
 return {dom,ctx,eval:code=>vm.runInContext(code,ctx),doc:dom.window.document};
}
test('arranque DOM, estado comercial, isla, pintura, persistencia y PDF',async()=>{
 const ui=await setup(),{doc,eval:run}=ui;
 try{
  assert.equal(run('App.stands.length'),18);assert.equal(doc.querySelectorAll('#plano .stand').length,18);assert.equal(doc.getElementById('erpForm').hidden,true);
  run("App.selected=new Set(['S-104']);renderOps()");assert.equal(doc.getElementById('ubi').value,'S-104');
  doc.getElementById('estado').value='Ocupado';doc.getElementById('estado').dispatchEvent(new ui.dom.window.Event('input'));
  doc.getElementById('nombreComercial').value='Compañía Cacao';doc.getElementById('nombreComercial').dispatchEvent(new ui.dom.window.Event('input'));
  assert.equal(run("App.stands.find(s=>s.ubi==='S-104').nombreComercial"),'Compañía Cacao');
  assert.ok(doc.querySelector('#plano [data-ubi="S-104"]').textContent.includes('Compañía Cacao'));
  assert.ok(doc.querySelector('#plano [data-ubi="S-102"] text[transform]'));
  run("App.selected=new Set(['S-104','S-105']);groupAction('join')");assert.equal(run('E.metrado(App.stands).conflictos'),0);
  run("App.selected=new Set(['I-401']);renderOps()");doc.getElementById('withStructure').click();await new Promise(r=>setImmediate(r));
  assert.equal(run("App.stands.find(s=>s.ubi==='I-401').estructura"),true);assert.ok(doc.querySelector('#lupa [data-edge*="I-401:G:"]'));
  doc.getElementById('createGrid').click();await new Promise(r=>setImmediate(r));assert.ok(run("App.stands.find(s=>s.ubi==='I-401').octanorm.internal.length")>0);
  await run('saveProject()');assert.equal(run('App.dirty'),false);assert.ok(ui.dom.window.localStorage.length);
  run("App.stands[0].nombreComercial='sin guardar'");await run('loadProject()');assert.equal(run('App.stands[0].nombreComercial'),'Cooperativa Pangoa');
  // Ejecuta el exportador real y valida su archivo con un lector independiente.
  run('window.testDownloads=[];download=(name,data,type)=>window.testDownloads.push({name,data,type})');await run('exportPdf()');
  const output=ui.dom.window.testDownloads[0];assert.equal(output.name,'plano-comercial-sandbox.pdf');
  const {PDFDocument}=require('pdf-lib'),pdf=await PDFDocument.load(Buffer.from(output.data));assert.equal(pdf.getPageCount(),1);assert.ok(output.data.length>2000);
  assert.ok(!doc.querySelector('input[type=checkbox]'));assert.ok(!/\p{Extended_Pictographic}/u.test(doc.body.textContent));
 }finally{ui.dom.window.close();}
});
test('Ctrl/Cmd + clic agrega y retira stands sin mover el conjunto',async()=>{
 const ui=await setup(),doc=ui.doc,run=ui.eval,fire=(ubi,options={})=>doc.querySelector(`#plano [data-ubi="${ubi}"]`).dispatchEvent(new ui.dom.window.MouseEvent('pointerdown',{bubbles:true,clientX:10,clientY:10,button:0,...options}));
 try{fire('S-104',{ctrlKey:true});fire('S-105',{ctrlKey:true});assert.equal(run('App.selected.size'),2);fire('S-104',{ctrlKey:true});assert.equal(run('App.selected.size'),1);assert.equal(run("App.selected.has('S-105')"),true);fire('S-106',{metaKey:true});assert.equal(run('App.selected.size'),2);assert.equal(run("App.stands.find(s=>s.ubi==='S-104').estructuraMeta.x"),9);}finally{ui.dom.window.close();}
});
test('calibración tiene X continuo, Y a grilla y calcula la escala con esos puntos',async()=>{
 const ui=await setup(),doc=ui.doc,run=ui.eval;
 try{
  run("setMode('calibrate')");const click=(x,y)=>doc.getElementById('plano').dispatchEvent(new ui.dom.window.MouseEvent('pointerdown',{bubbles:true,clientX:x,clientY:y,button:0}));
  click(1.237,.78);click(5.431,3.24);assert.equal(run('App.points[0].x'),1.237);assert.equal(run('App.points[0].y'),1);assert.equal(run('App.points[1].x'),5.431);assert.equal(run('App.points[1].y'),3);assert.equal(doc.getElementById('calibrationDialog').open,true);
  doc.getElementById('realMeters').value='3';doc.getElementById('applyCalibration').click();await new Promise(r=>setImmediate(r));assert.ok(Math.abs(run('App.config.pxPorMetro')-Math.hypot(5.431-1.237,2)*50/3)<1e-6);assert.equal(run('App.config.calibrated'),true);
 }finally{ui.dom.window.close();}
});
test('polígono guiado: vista previa, deshacer y cierre desde el primer punto',async()=>{
 const ui=await setup(),doc=ui.doc,run=ui.eval;
 try{
  run("setMode('polygon')");const click=(x,y)=>doc.getElementById('plano').dispatchEvent(new ui.dom.window.MouseEvent('pointerdown',{bubbles:true,clientX:x,clientY:y,button:0}));
  click(10,3);click(12,3);click(12,5);assert.equal(doc.getElementById('drawingHelp').hidden,false);assert.equal(doc.getElementById('closeDrawing').disabled,false);assert.match(doc.getElementById('drawingTitle').textContent,/3 vértice/);
  doc.getElementById('plano').dispatchEvent(new ui.dom.window.MouseEvent('pointermove',{clientX:10,clientY:5}));assert.equal(run('App.hover.y'),5);
  doc.getElementById('undoVertex').click();assert.equal(run('App.points.length'),2);assert.equal(doc.getElementById('closeDrawing').disabled,true);click(12,5);
  doc.querySelector('#plano [data-vertex="0"]').dispatchEvent(new ui.dom.window.MouseEvent('pointerdown',{bubbles:true,clientX:10,clientY:3,button:0}));assert.equal(run('App.config.obstacles.length'),2);assert.equal(run('App.mode'),'select');assert.equal(doc.getElementById('drawingHelp').hidden,true);
  run("setMode('polygon');App.points=[{x:0,y:0},{x:2,y:2},{x:0,y:2},{x:2,y:0}]");assert.throws(()=>run('finishPolygon()'),/cruzan/);assert.equal(run('App.config.obstacles.length'),2);
 }finally{ui.dom.window.close();}
});
test('carga de plano nuevo limpia la maqueta; reemplazar fondo conserva stands',async()=>{
 const ui=await setup(),doc=ui.doc,run=ui.eval;
 try{
  ui.dom.window.Image=class {naturalWidth=1000;naturalHeight=800;set src(_){queueMicrotask(()=>this.onload());}};
  ui.dom.window.fileFixture=new ui.dom.window.File([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=','base64')],'recinto-real.png',{type:'image/png'});
  doc.getElementById('baseImportMode').value='new';await run('UniversalIngest.file(window.fileFixture)');assert.equal(run('App.stands.length'),0);assert.equal(run('App.config.obstacles.length'),0);assert.equal(run('App.mode'),'calibrate');assert.equal(run('App.config.base.name'),'recinto-real.png');
  run("const undo=JSON.parse(App.history.pop());Object.assign(App,undo);changed()");assert.equal(run('App.stands.length'),18);
  doc.getElementById('baseImportMode').value='keep';await run('UniversalIngest.file(window.fileFixture)');assert.equal(run('App.stands.length'),18);assert.equal(run('App.config.obstacles.length'),1);
 }finally{ui.dom.window.close();}
});
test('ángulos en generador, giro del grupo, retícula, JSON y PDF',async()=>{
 const ui=await setup(),run=ui.eval;
 try{
  run("App.stands=[];App.config.obstacles=[];App.pending={w:2.5,h:2,n:2,start:800,prefix:'R-',rotation:30,rows:'2'};placeGenerated(5,5)");assert.equal(run('App.stands.length'),4);assert.equal(run('E.metrado(App.stands).conflictos'),0);const panels=run('E.metrado(App.stands).panel1'),friso=run('E.metrado(App.stands).frisoM');
  run('applySelectionAngle(45)');assert.equal(run('App.stands[0].estructuraMeta.rotacion'),45);assert.equal(run('E.metrado(App.stands).panel1'),panels);assert.equal(run('E.metrado(App.stands).frisoM'),friso);assert.equal(run('E.collisions(App.stands,[]).length'),0);assert.doesNotThrow(()=>run('E.validate(App.stands)'));
  assert.ok(ui.doc.querySelector('#plano .stand polygon'));assert.ok(ui.doc.querySelector('#plano .stand text[transform^="rotate(45"]'));
  run("App.stands[0].tipo='Isla';App.stands[0].octanorm.internal=E.internalGrid(App.stands[0],.5);App.stands[0].octanorm.internal[0].type='B+F';render();renderOps();window.testDownloads=[];download=(name,data,type)=>window.testDownloads.push({name,data,type})");
  await run('saveProject()');await run('loadProject()');assert.equal(run('App.stands[0].estructuraMeta.rotacion'),45);await run('exportPdf()');const {PDFDocument}=require('pdf-lib'),pdf=await PDFDocument.load(Buffer.from(ui.dom.window.testDownloads[0].data));assert.equal(pdf.getPageCount(),1);
 }finally{ui.dom.window.close();}
});
test('giros de stands guardados a 90 grados conservan módulos y tabiques internos',async()=>{
 const ui=await setup(),run=ui.eval;
 try{
  run("const legacy=E.make('LEGACY',5,5,3,2,{tipo:'Isla',estructuraMeta:{x:5,y:5,rotacion:90}});E.reset(legacy);legacy.octanorm.internal=E.internalGrid(legacy,.5);legacy.octanorm.internal[0].type='B+F';App.stands=[legacy];App.selected=new Set(['LEGACY']);render();renderOps()");
  const before=run('JSON.stringify(App.stands[0].octanorm)'),metrado=run('JSON.stringify(E.metrado(App.stands))');run('applySelectionAngle(45)');assert.equal(run('App.stands[0].estructuraMeta.baseRotacion'),90);assert.equal(run('JSON.stringify(App.stands[0].octanorm)'),before);assert.equal(run('JSON.stringify(E.metrado(App.stands))'),metrado);assert.doesNotThrow(()=>run('E.validate(App.stands)'));
 }finally{ui.dom.window.close();}
});
test('generador, colindancias y movimiento conservan ediciones no afectadas',async()=>{
 const ui=await setup(),run=ui.eval;
 try{
  run("App.pending={w:2.5,h:2,n:2,start:700,prefix:'T-',rotation:0,rows:'2'};placeGenerated(8,23)");
  assert.equal(run("App.stands.filter(s=>s.ubi.startsWith('T-')).length"),4);assert.equal(run('E.metrado(App.stands).conflictos'),0);assert.equal(run('App.selected.size'),4);
  run("window.a=App.stands.find(s=>s.ubi==='T-700');E.paint(App.stands,E.edges([a]).find(e=>e.side==='N'),'B+F');window.positions=[{s:a,x:a.estructuraMeta.x,y:a.estructuraMeta.y}];window.joints=E.physical(App.stands).filter(e=>e.owners.length>1).map(e=>({x1:e.x1,y1:e.y1,x2:e.x2,y2:e.y2,horizontal:e.horizontal,owners:e.owners.map(o=>o.s.ubi)}));a.estructuraMeta.x=15;a.estructuraMeta.y=26;reconcileMoved(positions,joints)");
  assert.equal(run('a.octanorm.sides.N[0].type'),'B+F');assert.equal(run('E.metrado(App.stands).conflictos'),0);assert.doesNotThrow(()=>run('E.validate(App.stands)'));
 }finally{ui.dom.window.close();}
});
test('dos sesiones detectan conflictos antes de sobrescribir',async()=>{
 const ui=await setup(),run=ui.eval;
 try{await run('saveProject()');run("let newer=JSON.parse(localStorage.getItem(Storage.key));newer.revision++;localStorage.setItem(Storage.key,JSON.stringify(newer))");await assert.rejects(run('saveProject()'),/Otra pestaña/);assert.equal(run('App.revision'),1);}finally{ui.dom.window.close();}
});
test('exportación incorpora una página de fondo PDF como objeto vectorial',async()=>{
 const {PDFDocument,PDFName,PDFDict}=require('pdf-lib'),source=await PDFDocument.create(),page=source.addPage([300,200]);page.drawText('FONDO VECTORIAL',{x:20,y:100,size:20});
 const bytes=await source.save(),ui=await setup();
 try{
  ui.dom.window.testPdf='data:application/pdf;base64,'+Buffer.from(bytes).toString('base64');
  ui.eval("App.baseData=window.testPdf;App.config.base={name:'Vector.pdf',page:1,preview:'data:image/png;base64,'};window.testDownloads=[];download=(name,data,type)=>window.testDownloads.push({name,data,type})");
  await ui.eval('exportPdf()');const output=ui.dom.window.testDownloads[0],pdf=await PDFDocument.load(Buffer.from(output.data));
  const resources=pdf.getPage(0).node.Resources(),objects=resources.lookup(PDFName.of('XObject'),PDFDict);assert.ok(objects.keys().length>=1);
 }finally{ui.dom.window.close();}
});
