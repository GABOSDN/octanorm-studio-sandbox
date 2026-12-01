// Reproducible, offline assembly. Run: node octanorm-studio-sandbox/build-preview.cjs
const fs=require('node:fs'),path=require('node:path');
const dir=__dirname,read=name=>fs.readFileSync(path.join(dir,name),'utf8');
function write(name,text){fs.writeFileSync(path.join(dir,name),text,'utf8');}
const source=fs.readFileSync(path.join(dir,'..','fase1','icons.js'),'utf8');
const icons={};for(const key of ['plan','folder','ruler','search','minus','plus','download','upload']){
  const match=source.match(new RegExp("(?:^|[\\s,])"+key+":'([^']*)'"));if(!match)throw Error('Icono central no encontrado: '+key);icons[key]=match[1];
}
write('IconsSandbox.html',`<script>\n// Snapshot local de fase1/icons.js; mismo trazo y currentColor.\nconst SandboxIcons={paths:${JSON.stringify(icons)},svg(name){return '<svg class="sdn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+(this.paths[name]||this.paths.plan)+'</svg>';}};\n</script>`);
const script=s=>s.replace(/<\/script/gi,'<\\/script');
function classicBundle(name){
  const input=read(name);if(!/export\{[^}]*\};?\s*$/.test(input))throw Error('Formato PDF.js inesperado: '+name);
  // Ambas distribuciones oficiales ya publican su API en globalThis.
  // Elimina solo el export ESM final y sustituye import.meta.url en ramas Node.
  return script(input.replace(/export\{[^}]*\};?\s*$/,'').replace(/import\.meta\.url/g,JSON.stringify('https://sandbox.invalid/inline-pdf.js')));
}
write('VendorPdf.html','<script>\n(function(){\n'+classicBundle('vendor/pdf.min.js')+'\n})();window.pdfjsReady=Promise.resolve(window.pdfjsLib);\n</script>');
// El handler local permite PDF.js sin importaciones/Worker Blob bloqueables en vistas embebidas.
write('VendorWorker.html','<script>\n(function(){\n'+classicBundle('vendor/pdf.worker.min.js')+'\n})();\n</script>');
write('VendorPdfLib.html','<script>\n'+script(read('vendor/pdf-lib.min.js'))+'\n</script>');
let html=read('Index.html').replace(/<\?!= include\('([^']+)'\); \?>/g,(_,name)=>read(name+'.html'));
if(/<\?!= include\(/.test(html))throw Error('Quedó una plantilla sin expandir.');
write('preview-sandbox.html',html);
write('EngineServer.gs','// Generado desde OctanormEngine.html. No editar directamente.\n'+read('OctanormEngine.html').replace(/^<script>\s*/,'').replace(/<\/script>\s*$/,'').replace('const OctanormEngine =','var OctanormEngine ='));
const context={module:{exports:{}}};require('node:vm').runInNewContext(read('EngineServer.gs'),context);write('stands.json',JSON.stringify(context.module.exports.demo(),null,2));
write('sandbox_config.json',JSON.stringify({version:1,pxPorMetro:50,widthPx:1600,heightPx:1600,base:null,demo:true,obstacles:[{name:'Columna 01',points:[{x:17,y:11},{x:17.6,y:11},{x:17.6,y:11.6},{x:17,y:11.6}]}]},null,2));
console.log('Preview autocontenido generado: '+Buffer.byteLength(html)+' bytes');
