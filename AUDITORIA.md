# Informe para el agente director

Fecha: 30 de noviembre de 2026.

## Solicitud y resultado

Se creó Octanorm Studio Sandbox en `octanorm-studio-sandbox/`, como proyecto independiente para Google Apps Script con preview local autocontenido. Incluye los ocho archivos solicitados, más includes locales para bibliotecas/iconos, motor de validación servidor generado, JSON de maqueta, ensamblador, documentación y pruebas.

La aplicación implementa plano unificado SVG, fondo PDF/imagen, calibración y obstáculos; modulación Octanorm; estados comerciales; generador de conjuntos; edición perimetral e interna por arrastre; colindancias sincronizadas; simulador JSON; metrado, CSV y PDF. La maqueta tiene 18 stands. Se ajustaron los códigos repetidos del pedido para mantener `ubi` único; el detalle está en README.

## Archivos y comportamiento

- `OctanormEngine.html`: geometría, módulos, partición de juntas, pintura, validación, colisiones y metrado. `EngineServer.gs` se genera desde el mismo código para validar también las escrituras del servidor.
- `CanvasPlano.html`: estado, adaptadores local/Apps Script, ingestión, escala, selección/movimiento, representación comercial y exportación vectorial PDF.
- `OpsEditor.html`: DragToggleEngine, lupa, acciones de grupo, retícula de islas, generador y simulador ERP.
- `StorageSandbox.gs`: carpeta exclusiva de prueba, binarios separados, LockService, revisión optimista, resumen SHA-256 de los stands y recuperación mediante respaldo. No elimina archivos de Drive.
- `Index.html`, `Estilos.html`, `IconsSandbox.html`: interfaz sin emojis, etiquetas redundantes ni checkboxes visibles. Los SVG proceden del conjunto centralizado existente. Ningún archivo de la interfaz principal del ERP fue modificado.
- `VendorPdf*.html`, `VendorWorker.html`, `vendor/`: PDF.js 6.5.438 y pdf-lib 1.17.1 locales, con licencias.
- `preview-sandbox.html`: salida ensamblada, sin scripts externos por URL. `build-preview.cjs` regenera el preview y los archivos derivados sin red.

No se migraron datos, no se modificaron archivos del ERP y no se creó ni desplegó ningún proyecto externo. Las descargas de bibliotecas públicas fueron las únicas operaciones externas de preparación.

## Verificación ejecutada

Comandos desde la raíz:

```powershell
node octanorm-studio-sandbox/build-preview.cjs
node --test octanorm-studio-sandbox/*.test.cjs
```

Resultado final: **28 pruebas aprobadas, 0 fallidas**.

- Doce pruebas de dominio/ensamblado: módulos e inversión, juntas, sincronización, metrado, retícula, validación de JSON, colisiones, maqueta y scripts empaquetados.
- Diez pruebas de integración con DOM simulado: arranque, reservas y nombre, rotación, operaciones, isla, generador, movimiento, guardado/recarga, conflicto entre sesiones y dos recorridos de exportación PDF. Se abrieron los PDF generados con pdf-lib; el segundo comprueba que hay un XObject para el fondo PDF vectorial.
- Tres pruebas de Apps Script con servicios simulados: carpeta/LockService/revisiones, binarios y aislamiento de carpeta, recuperación de la última pareja consistente de JSON tras interrupción.

## Límites y comprobaciones pendientes

- El navegador integrado rechazó la navegación `file://` por su política de protocolos. No se realizó inspección visual real, ni prueba real de arrastre, portapapeles, worker PDF.js o descarga de archivos desde navegador. Las pruebas DOM y PDF no sustituyen esa revisión.
- No se probaron Apps Script, OAuth ni Drive reales. El README indica los archivos y pasos para un proyecto nuevo privado.
- La importación de Drive en local depende de CORS/autenticación; la carga de archivo es la alternativa implementada. El guardado local depende de la cuota del navegador. Los recursos auxiliares para algunos PDF especializados no están incorporados.
- En juntas parciales desalineadas, la partición común puede incrementar las piezas de 0.5 m respecto de una pared aislada. Parantes son estimados por nodos, sujetos a revisión del proveedor. Las colisiones son advertencias.
- El JSON del ERP debe cumplir la representación de `estructuraMeta` y `octanorm` documentada; no se encontró una definición existente de esos campos en `fase1`, `apps-script` o `src` para verificar una equivalencia más específica.

Para completar la comprobación manual, abrir el preview en Chrome/Edge actualizado y seguir “Probar al instante” del README; después desplegar en un proyecto nuevo con acceso Solo yo, guardar y comprobar los archivos en la carpeta de prueba.

## Actualización de usabilidad y ángulos

Se añadió Cargar mi plano en la cabecera y la elección explícita entre plano nuevo sin stands o conservar la distribución al reemplazar el fondo. Se activa la calibración después de cargar. Los puntos de escala conservan X continuo y ajustan Y a la grilla. La creación de polígonos incorpora instrucciones por paso, vértices numerados, vista previa, cierre por primer punto/Enter/doble clic/botón, deshacer y validación de cruces. Ctrl/Cmd + clic alterna la selección; el marco conserva la selección previa con esos modificadores.

El motor trabaja ahora con transformaciones entre coordenadas locales/globales para admitir ángulos libres en SVG, colindancias, retícula, barras, colisiones y PDF. El generador crea filas inclinadas; la selección puede girar como conjunto. Los JSON anteriores a 90° mantienen su marco mediante baseRotacion dentro de estructuraMeta. x/y admite decimales para preservar juntas inclinadas. Los giros y movimientos que generan piezas fuera del módulo se revierten. No se ha desplegado esta actualización ni cambiado datos del ERP o archivos del usuario.

Se añadieron pruebas de Ctrl/Cmd, snap vertical de escala, flujo de polígonos y rechazo de cruces, modos de carga con Image simulado, geometría en varios ángulos, generación/giro/retícula/guardado/PDF y conservación de proyectos antiguos a 90°. La ejecución final consta de 25 pruebas: 12 de dominio, 10 de DOM/integración y 3 de servicios Apps Script simulados. Continúa pendiente la comprobación visual en navegador real y Apps Script real; las nuevas interacciones se verificaron con eventos del DOM simulado.

## Corrección posterior de la carga del plano

Se reprodujo una incompatibilidad con la biblioteca PDF.js real: el PDFDocumentProxy de la versión incluida no tiene destroy(). La llamada anterior abortaba la carga antes de registrar el fondo. Se corrigió el ciclo de vida usando LoadingTask.destroy() en finally. Se incorporó un selector nativo de archivos visible además de los botones, progreso y errores persistentes. Los formatos se reconocen por su contenido y la previsualización PDF reduce automáticamente la resolución de páginas grandes a un presupuesto de 16 megapíxeles. Los PNG/JPG grandes generan una vista reducida y conservan su original.

El ensamblador adapta los bundles oficiales a scripts clásicos aislados: retira el export ESM final y sustituye import.meta.url en ramas Node. Las APIs ya publicadas por la biblioteca se conservan en globalThis. El handler PDF se carga en la misma pestaña, eliminando la dependencia de importaciones y workers Blob en el entorno embebido. Esta compatibilidad puede hacer que el procesamiento de PDF complejos ocupe el hilo de la interfaz. No se modificaron los archivos originales de vendor.

Se ejecutó node octanorm-studio-sandbox/build-preview.cjs y node --test octanorm-studio-sandbox/*.test.cjs. Resultado: 28 pruebas aprobadas. Las tres nuevas pruebas arrancan el HTML ensamblado completo, comprueban el selector visible y el botón, leen un PDF válido grande con PDF.js real, verifican la liberación de LoadingTask y el cambio de página fuera de rango, y comprueban el rechazo de un archivo inválido sin perder el proyecto. Solo el dibujo Canvas2D está simulado; no se verificó visualmente la carga en el navegador del usuario. El navegador integrado volvió a bloquear el acceso a file://, por lo que se cerró esa comprobación sin usar otras superficies para eludir el bloqueo. No se desplegó en Apps Script ni se leyó el archivo real del usuario, cuya ruta no se proporcionó.
