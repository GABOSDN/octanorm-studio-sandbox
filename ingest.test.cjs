const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {JSDOM}=require('jsdom'),{PDFDocument}=require('pdf-lib');
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=';
async function setupFullPreview(){
 const html=fs.readFileSync(path.join(__dirname,'preview-sandbox.html'),'utf8'),dom=new JSDOM(html,{url:'https://sandbox.local/',runScripts:'outside-only',pretendToBeVisual:true}),ctx=dom.getInternalVMContext();
 Object.assign(dom.window,{DOMMatrix:class{},ReadableStream,TextDecoder,TextEncoder,structuredClone,ResizeObserver:class{observe(){}}});
 for(const script of [...dom.window.document.scripts])vm.runInContext(script.textContent,ctx);
 await new Promise(resolve=>setImmediate(resolve));
 return {dom,run:code=>vm.runInContext(code,ctx),close:()=>dom.window.close()};
}
test('HTML ensamblado arranca completo y ofrece un selector nativo visible',async()=>{
 const ui=await setupFullPreview();try{assert.equal(ui.run('App.stands.length'),18);const input=ui.dom.window.document.getElementById('baseFileNative');assert.notEqual(ui.dom.window.getComputedStyle(input).display,'none');assert.equal(typeof input.onchange,'function');let opened=0;input.showPicker=()=>opened++;ui.dom.window.document.getElementById('loadBaseTop').click();assert.equal(opened,1);assert.ok(ui.dom.window.pdfjsLib.getDocument);assert.ok(ui.dom.window.pdfjsWorker.WorkerMessageHandler);}finally{ui.close();}
});
test('PDF.js real lee el plano y la carga libera LoadingTask, no PDFDocumentProxy',async()=>{
 const doc=await PDFDocument.create();doc.addPage([12000,9000]);const bytes=await doc.save(),ui=await setupFullPreview();
 try{
  ui.dom.window.pdfBytes=Array.from(bytes);ui.dom.window.fixturePng=png;
  // Lectura y viewport reales. Solo el dibujo raster se sustituye, pues jsdom no tiene Canvas2D.
  ui.run(`window.destroyedTasks=0;window.renderedPages=0;window.realGetDocument=pdfjsLib.getDocument;pdfjsLib.getDocument=params=>{const task=window.realGetDocument(params);return {promise:task.promise.then(doc=>{window.proxyDestroyType=typeof doc.destroy;const getPage=doc.getPage.bind(doc);doc.getPage=async number=>{const page=await getPage(number);page.render=()=>{window.renderedPages++;return {promise:Promise.resolve()};};return page;};return doc;}),destroy:async()=>{window.destroyedTasks++;await task.destroy();}};};HTMLCanvasElement.prototype.getContext=()=>({});HTMLCanvasElement.prototype.toDataURL=()=>window.fixturePng;window.fileFixture=new File([new Uint8Array(window.pdfBytes)],'plano-real.pdf',{type:'application/octet-stream'});`);
  await ui.run('UniversalIngest.file(window.fileFixture)');
  assert.equal(ui.run('window.proxyDestroyType'),'undefined');assert.equal(ui.run('window.destroyedTasks'),1);assert.equal(ui.run('window.renderedPages'),1);assert.equal(ui.run('App.config.base.name'),'plano-real.pdf');assert.equal(ui.run('App.stands.length'),0);assert.equal(ui.run('App.mode'),'calibrate');assert.ok(ui.run('App.config.widthPx*App.config.heightPx')<=16000000.1);assert.ok(ui.dom.window.document.querySelector('#plano image'));assert.match(ui.dom.window.document.getElementById('baseFeedback').textContent,/Plano cargado/);
  await assert.rejects(ui.run('prepareBase(App.baseData,2)'),/Página fuera de rango/);assert.equal(ui.run('window.destroyedTasks'),2);
 }finally{ui.close();}
});
test('rechazo de archivo inválido conserva el proyecto y muestra el error junto al selector',async()=>{
 const ui=await setupFullPreview();try{ui.run("window.badFile=new File(['contenido que no es un plano'],'plano.pdf',{type:'application/pdf'})");await assert.rejects(ui.run('UniversalIngest.file(window.badFile)'),/no es un PDF/);assert.equal(ui.run('App.stands.length'),18);assert.equal(ui.run('App.config.base'),null);assert.equal(ui.dom.window.document.getElementById('baseFeedback').getAttribute('role'),'alert');assert.equal(ui.dom.window.document.getElementById('baseFileNative').disabled,false);}finally{ui.close();}
});
