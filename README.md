# Octanorm Studio Sandbox

Proyecto experimental independiente. Todos sus archivos están en esta carpeta. No modifica el ERP ni sus datos. Incluye una maqueta de 18 stands, un recinto vectorial de demostración y almacenamiento separado.

## Probar al instante

1. Abre `preview-sandbox.html` en Chrome o Edge actualizado. No necesita instalación, servidor ni conexión para la maqueta, PNG/JPEG, edición y exportaciones. PDF.js y pdf-lib están incorporados.
2. Pulsa **Cargar mi plano** (cabecera) o **Cargar PDF / PNG** (panel izquierdo). Si la ventana de archivos no se abre, usa directamente **Seleccionar archivo / Elegir archivo** en el panel izquierdo. El selector nativo permanece visible; debajo se muestran el progreso y los errores de carga. Elige **Plano nuevo: comenzar sin stands** para retirar la maqueta al cargar tu archivo, o **Reemplazar fondo: conservar stands**. La carga se puede deshacer con Ctrl+Z. Selecciona un stand o arrastra sobre el fondo para seleccionar un grupo. Ctrl + clic agrega o retira stands; también funcionan Cmd y Shift. Arrastra los stands para moverlos; usa la rueda para zoom y Desplazar para pan.
3. Pinta tramos en la lupa de Operaciones. Los bordes compartidos cambian en ambos stands. También puedes enfocar un tramo con Tab y pintarlo con Enter o Espacio.
4. Cambia estado, nombre, categoría o friso en Simulador ERP. Los campos editan el primer stand de la selección; las acciones de operaciones y estructura actúan sobre el grupo.
5. Guarda el proyecto para conservarlo en `localStorage`. Exporta `stands.json`, el CSV para Excel o el PDF del plano.

La vista local utiliza `MockDriveAdapter` y la clave `octanorm-studio-sandbox-v1`. El guardado es explícito. Ctrl+S guarda; Ctrl+Z deshace cambios en memoria; Escape cancela la herramienta. Recargar se bloquea si hay cambios pendientes. La maqueta se puede restaurar y deshacer.

El origen `file://` y la cuota de `localStorage` dependen del navegador. El límite de archivo es 15 MB, pero un fondo grande puede superar antes la cuota local. En ese caso se conserva el guardado anterior y se informa del problema. Usa Apps Script/Drive para fondos grandes. La copia local guarda el archivo original y regenera la vista al cargar, evitando persistir dos imágenes.

## Subir a un proyecto nuevo de Google Apps Script

1. Crea un proyecto independiente llamado **Octanorm Studio Sandbox** en Apps Script. No reutilices el ID del proyecto ERP.
2. En Configuración, habilita la visualización de `appsscript.json` y copia su contenido.
3. Crea los archivos de script `Code.gs`, `StorageSandbox.gs` y `EngineServer.gs` y copia su contenido. Apps Script puede mostrar los nombres sin la extensión `.gs`.
4. Crea estos archivos HTML, sin repetir la extensión en el nombre del editor: `Index`, `Estilos`, `OctanormEngine`, `CanvasPlano`, `OpsEditor`, `IconsSandbox`, `VendorPdf`, `VendorWorker`, `VendorPdfLib`.
5. Despliega como aplicación web, ejecutada por ti y con acceso **Solo yo**. El manifiesto también fija ese acceso. Autoriza Drive para este proyecto de prueba.
6. Abre la aplicación y pulsa Guardar proyecto. Se crea una carpeta nueva **Octanorm Studio Sandbox - PRUEBAS**, con `stands.json` y `sandbox_config.json`. El vínculo de la cabecera abre esa carpeta.

No subas `preview-sandbox.html` como `Index`: es exclusivamente la versión local ya ensamblada. `vendor/`, pruebas, archivos JSON de ejemplo y `build-preview.cjs` tampoco son archivos de Apps Script.

La propiedad de script `OCTANORM_SANDBOX_FOLDER_ID` identifica exclusivamente la carpeta creada. El fondo se guarda como PDF/PNG/JPEG binario en esa carpeta. El JSON de configuración referencia su ID y página; no guarda el raster de previsualización. Se conservan las versiones anteriores del fondo para recuperación; no se borra ningún archivo de Drive.

Las lecturas/escrituras de proyecto usan `LockService`. Cada guardado comprueba una revisión para rechazar sesiones desactualizadas. Un SHA-256 relaciona `stands.json` con su configuración. Antes de escribir se guarda la pareja anterior en `sandbox_backup.json`; al cargar se recupera si se detecta una interrupción entre los dos JSON. Drive no ofrece una transacción atómica entre archivos. Si falla el primer guardado antes de registrar configuración, la aplicación inicia con la maqueta y permite guardar de nuevo.

No se ha creado ni desplegado un proyecto de Google en esta entrega. Las pruebas de Apps Script son simulaciones locales de sus servicios; falta validar permisos, render y almacenamiento en el despliegue real.

## Fondo y escala

- Carga por archivo, arrastre, portapapeles con imagen/PDF o enlace de Drive. Pegar un PDF requiere que el navegador reciba un archivo en el portapapeles; pegar únicamente el nombre de un archivo no transfiere sus bytes.
- En Apps Script los enlaces de Drive se leen con tus permisos. En local, Drive puede impedir la descarga por CORS o autenticación: descarga el archivo y arrástralo al sandbox.
- PDF.js muestra una página del PDF. El selector permite cambiarla. El PDF exportado incorpora la página seleccionada del archivo original, conservando sus vectores; un fondo PNG/JPEG sigue siendo raster.
- Después de cargar un fondo se activa Calibrar escala. Los dos puntos ajustan únicamente su coordenada Y a la grilla de 0.5 m; X es continuo. Una guía horizontal y la vista previa muestran la posición. Después de los dos clics, ingresa los metros conocidos. El sandbox bloquea la colocación del generador hasta calibrar. Los stands conservan medidas reales; el fondo cambia su relación de píxeles por metro.
- Para un obstáculo poligonal, activa la herramienta y pulsa cada esquina. Verás los vértices numerados, la superficie prevista y una línea hacia el cursor. Puedes arrastrar los vértices intermedios antes de cerrar. Con tres o más puntos, pulsa el primer punto, Enter, doble clic o Cerrar polígono. Retroceso, clic derecho o Deshacer punto retiran el último vértice; Escape cancela. Se rechazan lados cruzados, vértices repetidos y áreas nulas. Los obstáculos se pueden retirar desde la lista. Las colisiones avisan, no bloquean el movimiento.
- PDF.js se incorpora en versión 6.5.438, con handler local en la misma pestaña y evaluación dinámica de documentos deshabilitada. El bundle se ejecuta sin importaciones ESM ni workers Blob. PDF con fuentes no incrustadas especiales, CMaps externos o codecs que requieren archivos auxiliares de PDF.js puede necesitar recursos adicionales; no se han empaquetado esos recursos. La lectura de un PDF válido se probó con PDF.js real y el HTML ensamblado. El dibujo Canvas2D se simuló en esa prueba y sigue pendiente comprobarlo visualmente en navegador. La previsualización de PDF grandes se adapta a un presupuesto de 16 megapíxeles, conservando el PDF original para exportación vectorial.

## Modelo de datos

Cada stand usa `ubi`, `estado`, `nombreComercial`, `categoria`, `tipo`, `tamano`, `anchoM`, `fondoM`, `frentes`, `friso`, `estructura`, `estructuraMeta`, `octanorm`. No hay acceso directo a archivos del ERP.

`estructura` es booleano. `estructuraMeta` contiene `{x, y, rotacion}` en metros y grados. Admite ángulos libres (la interfaz acepta -360° a 360°). Los valores x/y son la esquina del rectángulo local antes del giro alrededor de su centro; pueden tener decimales para conservar las juntas de una fila inclinada. El movimiento aplica desplazamientos con imán de 0.5 m. `baseRotacion` (0 o 90) conserva el marco de modulación de los proyectos anteriores; un stand antiguo a 90° se abre con el mismo aspecto y las mismas piezas. El ancho y fondo nominales no cambian al girar. Los lados N/E/S/W identifican los lados del marco local y giran con el stand. `octanorm.sides` guarda arreglos `{len, type}`, `octanorm.internal` guarda tramos internos `{x1,y1,x2,y2,type}` relativos a la esquina visible del stand y `octanorm.reverse` registra inversiones.

Las paredes compartidas se resuelven sobre líneas colineales en cualquier ángulo. El metrado y las barras de 0.40 m usan la geometría girada; la selección por marco y las colisiones usan los polígonos reales. Un giro o movimiento que produce una junta ajena al módulo de 0.5 m se rechaza y revierte.

Los únicos tipos de tramo son `P`, `F`, `A`, `B`, `B+F`: B y B+F son el mismo elemento de barra de 0.40 m con un atributo de friso superior. No hay puertas. `friso` contiene el texto comercial del letrero; los tramos F/B+F determinan el metrado del cabezal.

`stands.json` y `sandbox_config.json` incluidos son ejemplos reproducibles. Puedes importar el primero desde el simulador. Para importar JSON del ERP es necesario que cumpla este contrato; el sandbox rechaza medidas ajenas a 0.5 m, ubicaciones duplicadas y bordes contradictorios. Si el ERP usa otra representación dentro de `estructuraMeta` u `octanorm`, necesita una transformación explícita antes de importar.

Los módulos sin juntas parciales conservan las reglas solicitadas: `2.5 → [1,0.5,1]`, `4.5 → [1,1,0.5,1,1]`, `3.5 → [1,0.5,1,1]`, `1.5 → [1,0.5]`; los metros enteros usan módulos de 1 m. La inversión actúa sobre el lado elegido y sincroniza la contraparte. En una colindancia parcial con módulos desalineados, se divide en los extremos comunes de 0.5 m para mantener una sola pieza física coherente; esa junta puede requerir más paneles de 0.5 m que un lado aislado.

El generador permite filas 1 x N, conjuntos 2 x N o una Isla individual (inicialmente Solo Piso), ángulo libre y prefijo/correlativo. El campo del generador expresa el ángulo del conjunto. En el panel de la selección, escribe el ángulo y pulsa Aplicar ángulo: el grupo gira alrededor de su centro, conserva las orientaciones relativas, los módulos y la retícula. Se coloca con un clic. Asigna paredes en juntas y frisos hacia el exterior. Al mover se conserva la edición de bordes que no cambian de colindancia y se actualizan las juntas nuevas o liberadas. Las islas con estructura permiten retículas internas 0.5/1 m. Cambiar el paso de retícula conserva los tipos en las secciones que se solapan; Restaurar estándar limpia la edición del conjunto.

El metrado usa intervalos por coordenadas globales, elimina duplicados y estima los parantes por nodos únicos. No incluye alturas, conectores, placas base ni ingeniería de estabilidad. Los frentes cuentan lados con algún tramo abierto, friso o barra. El CSV con separador `;` y BOM UTF-8 se abre en Excel.

La maqueta resuelve códigos repetidos del pedido: la isla central usa S-104 a S-107 y la fila ocupada usa S-102, S-103 y S-108 a S-113. C-201 a C-204 muestran 2.5 m; G-301 tiene barras alternadas e I-401 es una isla institucional sin estructura inicial.

## Reconstrucción y verificaciones

Desde la raíz del ERP:

```powershell
node octanorm-studio-sandbox/build-preview.cjs
node --test octanorm-studio-sandbox/*.test.cjs
```

El ensamblador reutiliza las rutas SVG centralizadas en `fase1/icons.js`, regenera los includes de bibliotecas, el motor servidor, los JSON de maqueta y el preview. No requiere red. La interfaz no carga iconos ni scripts por CDN. Las bibliotecas vendorizadas incluyen sus licencias en `vendor/`.

Las pruebas verifican modulación, juntas completas/parciales, sincronización de pintura, metrado, islas, JSON, colisiones, DOM, reservas, generación de conjuntos, movimiento, guardado local, PDF exportado y mocks de Drive/LockService/recuperación. El navegador integrado de Codex bloqueó `file://`; por eso esta entrega no tiene una inspección visual real ni pruebas reales de mouse/portapapeles/PDF.js. Abrir el preview en Chrome/Edge y seguir los pasos iniciales permite completar esa comprobación.

Referencias técnicas: [PDF.js: ejemplos oficiales](https://mozilla.github.io/pdf.js/examples/) y [pdf-lib: PDFDocument](https://pdf-lib.js.org/docs/api/classes/pdfdocument).

### Corrección de carga PDF

La versión inicial intentaba liberar PDFDocumentProxy con doc.destroy(), método ausente en PDF.js 6.5.438. Se sustituyó por LoadingTask.destroy() en un bloque finally que también libera las cargas fallidas. La detección del formato se hace por la cabecera del archivo; admite archivos PDF/PNG/JPG cuyo MIME venga vacío o genérico. Un archivo inválido deja el proyecto anterior intacto y muestra el motivo junto al selector.
