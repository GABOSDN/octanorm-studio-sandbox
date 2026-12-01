const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
function mock(){
 const files=new Map(),props=new Map();let seq=0,depth=0;
 const iterator=arr=>({hasNext:()=>arr.length>0,next:()=>arr.shift()});
 const folder={getId:()=> 'sandbox',getUrl:()=> 'https://drive.google.com/drive/folders/sandbox',getFilesByName:name=>iterator([...files.values()].filter(f=>f.name===name)),createFile:(name,text,mime)=>{
  const blob=typeof name==='object'?name:{text,mime,name};const file={id:'f'+(++seq),name:blob.name,text:blob.text||'',mime:blob.mime||mime,bytes:blob.bytes,getId(){return this.id;},setContent(value){this.text=value;},getBlob(){return {getDataAsString:()=>file.text,getContentType:()=>file.mime,getBytes:()=>file.bytes||Buffer.from(file.text)};},getParents:()=>iterator([folder])};files.set(file.id,file);return file;
 }};
 const context={console,DriveApp:{createFolder:()=>folder,getFolderById:()=>folder,getFileById:id=>{if(id==='foreign')return {getParents:()=>iterator([{getId:()=> 'ERP'}])};if(!files.has(id))throw Error('Archivo no existe');return files.get(id);}},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)})},LockService:{getScriptLock:()=>({waitLock:()=>depth++,releaseLock:()=>depth--})},MimeType:{PLAIN_TEXT:'text/plain'},Utilities:{DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(_algorithm,text)=>crypto.createHash('sha256').update(text).digest(),base64Encode:bytes=>Buffer.from(bytes).toString('base64'),base64Decode:s=>Buffer.from(s,'base64'),newBlob:(bytes,mime,name)=>({bytes,mime,name})}};
 vm.createContext(context);for(const name of ['EngineServer.gs','StorageSandbox.gs'])vm.runInContext(fs.readFileSync(path.join(__dirname,name),'utf8'),context);
 return {context,files,folder,depth:()=>depth};
}
const config=()=>({version:1,pxPorMetro:50,widthPx:1600,heightPx:1600,base:null,obstacles:[]});
test('Apps Script: inicialización aislada, LockService, esquema y revisión',()=>{
 const m=mock(),s=m.context;const first=s.loadSandbox();assert.equal(first.stands,null);assert.equal(m.depth(),0);
 const stands=s.OctanormEngine.demo();let saved=s.saveSandbox({stands,config:config(),revision:0});assert.equal(saved.revision,1);assert.equal(s.loadSandbox().stands.length,18);assert.equal(m.depth(),0);
 assert.throws(()=>s.saveSandbox({stands,config:config(),revision:0}),/Otra sesión/);assert.equal(m.depth(),0);
 stands[0].ubi=stands[1].ubi;assert.throws(()=>s.saveSandbox({stands,config:config(),revision:1}),/único/);
});
test('Apps Script: binario separado, sin borrar archivos, y carpeta protegida',()=>{
 const m=mock(),s=m.context,c=config();c.base={data:'data:image/png;base64,aG9sYQ==',preview:'no guardar',page:1};
 const saved=s.saveSandbox({stands:s.OctanormEngine.demo(),config:c,revision:0});assert.ok(saved.base.fileId);assert.ok(!saved.base.data);assert.ok(!saved.base.preview);
 assert.equal(s.readSandboxBase(saved.base.fileId),'data:image/png;base64,aG9sYQ==');assert.throws(()=>s.readSandboxBase('foreign'),/carpeta/);
 const bad=config();bad.base={fileId:'foreign'};assert.throws(()=>s.saveSandbox({stands:s.OctanormEngine.demo(),config:bad,revision:1}),/carpeta/);assert.equal(m.depth(),0);
});
test('Apps Script: recuperación consistente tras interrupción entre dos JSON',()=>{
 const m=mock(),s=m.context,stands=s.OctanormEngine.demo();s.saveSandbox({stands,config:config(),revision:0});
 stands[0].nombreComercial='Guardado 2';s.saveSandbox({stands,config:config(),revision:1});
 const file=[...m.files.values()].find(f=>f.name==='stands.json');file.text='[]';
 assert.throws(()=>s.saveSandbox({stands,config:config(),revision:2}),/incompleto/);
 const recovered=s.loadSandbox();assert.equal(recovered.recovered,true);assert.equal(recovered.revision,1);assert.equal(recovered.stands[0].nombreComercial,'Cooperativa Pangoa');assert.equal(m.depth(),0);
});
