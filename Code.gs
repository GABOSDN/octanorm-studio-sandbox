function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate().setTitle('Octanorm Studio Sandbox');
}
function include(name) {
  if (['Estilos','OctanormEngine','CanvasPlano','OpsEditor','VendorPdf','VendorWorker','VendorPdfLib','IconsSandbox'].indexOf(name) < 0) throw new Error('Include inválido');
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}
