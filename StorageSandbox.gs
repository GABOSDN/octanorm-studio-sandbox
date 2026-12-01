/* Almacenamiento independiente. Nunca usa IDs ni archivos del ERP. */
function sandboxFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('OCTANORM_SANDBOX_FOLDER_ID');
  if (id) return DriveApp.getFolderById(id);
  var folder = DriveApp.createFolder('Octanorm Studio Sandbox - PRUEBAS');
  props.setProperty('OCTANORM_SANDBOX_FOLDER_ID', folder.getId());
  return folder;
}
function sandboxJson_(folder, name, fallback) {
  var files = folder.getFilesByName(name);
  return files.hasNext() ? JSON.parse(files.next().getBlob().getDataAsString('UTF-8')) : fallback;
}
function sandboxWrite_(folder, name, value) {
  var text = JSON.stringify(value, null, 2), files = folder.getFilesByName(name);
  if (files.hasNext()) files.next().setContent(text);
  else folder.createFile(name, text, MimeType.PLAIN_TEXT);
}
function loadSandbox() {
  var lock = LockService.getScriptLock();lock.waitLock(30000);
  try {
    var folder = sandboxFolder_(), config = sandboxJson_(folder, 'sandbox_config.json', null),stands=config?sandboxJson_(folder,'stands.json',null):null,recovered=false;
    if(config&&config.standsDigest&&sandboxDigest_(stands)!==config.standsDigest){
      var backup=sandboxJson_(folder,'sandbox_backup.json',null);
      if(!backup||!backup.config||!backup.stands||sandboxDigest_(backup.stands)!==backup.config.standsDigest)throw new Error('Guardado incompleto sin respaldo válido. Revise sandbox_backup.json.');
      config=backup.config;stands=backup.stands;sandboxWrite_(folder,'stands.json',stands);sandboxWrite_(folder,'sandbox_config.json',config);recovered=true;
    }
    return {config:config, stands:stands, revision:config ? config.revision || 0 : 0, folderUrl:folder.getUrl(),recovered:recovered};
  } finally {lock.releaseLock();}
}
function saveSandbox(payload) {
  if (!payload || !Array.isArray(payload.stands) || payload.stands.length > 2000 || !payload.config) throw new Error('Proyecto inválido');
  payload.stands=OctanormEngine.validate(payload.stands);
  if(!Number.isFinite(payload.config.pxPorMetro)||payload.config.pxPorMetro<=0||!Number.isFinite(payload.config.widthPx)||payload.config.widthPx<=0||!Number.isFinite(payload.config.heightPx)||payload.config.heightPx<=0||!Array.isArray(payload.config.obstacles))throw new Error('Configuración inválida');
  var required=['ubi','estado','nombreComercial','categoria','tipo','tamano','anchoM','fondoM','frentes','friso','estructura','estructuraMeta','octanorm'];
  var seen={};payload.stands.forEach(function(s){
    if(required.some(function(k){return !Object.prototype.hasOwnProperty.call(s,k);}) || !s.ubi || seen[s.ubi]) throw new Error('Esquema de stand o ubi inválido');
    seen[s.ubi]=true;
  });
  var lock=LockService.getScriptLock();lock.waitLock(30000);
  try {
    var folder=sandboxFolder_(),old=sandboxJson_(folder,'sandbox_config.json',null),revision=old?old.revision||0:0;
    if(old&&old.standsDigest&&sandboxDigest_(sandboxJson_(folder,'stands.json',null))!==old.standsDigest)throw new Error('Hay un guardado incompleto. Recargue para recuperar el respaldo antes de guardar.');
    if(payload.revision!==revision)throw new Error('Otra sesión guardó cambios. Exporte su JSON y recargue antes de guardar.');
    var config=JSON.parse(JSON.stringify(payload.config));config.revision=revision+1;config.standsDigest=sandboxDigest_(payload.stands);
    // Archivo binario separado del JSON; configuración conserva únicamente el ID.
    if(config.base && config.base.data) {
      var match=/^data:(application\/pdf|image\/png|image\/jpeg);base64,([A-Za-z0-9+/=\r\n]+)$/.exec(config.base.data);
      if(!match || match[2].length>20000000)throw new Error('Base inválida o superior a 15 MB.');
      var blob=Utilities.newBlob(Utilities.base64Decode(match[2]),match[1],match[1]==='application/pdf'?'plano-base.pdf':match[1]==='image/png'?'plano-base.png':'plano-base.jpg');
      var file=folder.createFile(blob);config.base.fileId=file.getId();delete config.base.data;delete config.base.preview;
    }
    if(config.base){delete config.base.preview;if(config.base.fileId)sandboxOwnBase_(folder,config.base.fileId);}
    // Recuperación de la última pareja consistente en caso de fallo entre escrituras.
    if(old)sandboxWrite_(folder,'sandbox_backup.json',{config:old,stands:sandboxJson_(folder,'stands.json',[])});
    sandboxWrite_(folder,'stands.json',payload.stands);
    sandboxWrite_(folder,'sandbox_config.json',config);
    return {revision:config.revision,base:config.base,folderUrl:folder.getUrl()};
  } finally {lock.releaseLock();}
}
function readSandboxBase(fileId) {
  var folder=sandboxFolder_(),file=sandboxOwnBase_(folder,fileId);
  var blob=file.getBlob();return 'data:'+blob.getContentType()+';base64,'+Utilities.base64Encode(blob.getBytes());
}
function sandboxOwnBase_(folder,fileId){
  var file=DriveApp.getFileById(fileId),parents=file.getParents(),inside=false;
  while(parents.hasNext())if(parents.next().getId()===folder.getId())inside=true;
  if(!inside)throw new Error('El fondo no pertenece a la carpeta de pruebas.');
  return file;
}
function sandboxDigest_(value){
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(value),Utilities.Charset.UTF_8));
}
function importSandboxDriveLink(url) {
  var match=String(url).match(/(?:\/d\/|[?&]id=)([\w-]{15,})/);
  if(!/^https:\/\/(drive|docs)\.google\.com\//.test(url)||!match)throw new Error('Use un enlace de archivo de Google Drive.');
  var file=DriveApp.getFileById(match[1]),blob=file.getBlob(),type=blob.getContentType();
  if(['application/pdf','image/png','image/jpeg'].indexOf(type)<0||blob.getBytes().length>15000000)throw new Error('Solo PDF, PNG o JPEG de hasta 15 MB.');
  return {name:file.getName(),data:'data:'+type+';base64,'+Utilities.base64Encode(blob.getBytes())};
}
