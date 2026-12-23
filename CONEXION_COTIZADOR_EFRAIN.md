# Cotizaciones de SANARÉ en la tabla general

Esta versión no tiene un panel de cotizaciones de Efraín. El dashboard escucha la colección `cotizaciones_efrain` del proyecto Firebase `cotizador-30` y muestra sus documentos en **Detalle de cotizaciones**, con la misma marca SANARE y las mismas columnas de siempre. Los filtros, KPI y CSV incluyen estos registros. No se migra ni duplica ningún registro, por lo que los folios previamente guardados se conservan. El cotizador no requiere actualización para este cambio visual.

## Publicación
1. Descomprime la ZIP y actualiza los archivos del repositorio del Dashboard INNVIDA (incluidos index.html, js/main.js y css/styles.css).
2. Recarga el dashboard con Ctrl+F5. Usa Limpiar filtros y busca el folio si no lo ves directamente.
3. Si aparece un aviso pequeño dentro de Detalle de cotizaciones indicando que no se cargaron todas las cotizaciones, revisa la conexión o el permiso de consulta de Firebase.

## Permiso de consulta (únicamente si todavía no se configuró)
El guardado desde el cotizador ya no requiere permisos individuales. Para no hacer públicos los datos de pacientes, la lectura y el seguimiento del dashboard conservan el permiso administrativo de consulta. No existe una segunda pantalla de acceso: Firebase utiliza una sesión anónima automática. Una vez autorizado el navegador del dashboard, no hay que repetir la configuración mientras se conserve su identidad.

- En Firebase Console, proyecto cotizador-30, Firestore Database → Datos, crea o abre la colección `cotizaciones_efrain_accesos`.
- Crea un documento con el ID exacto del UID mostrado en el aviso de la tabla (no uses ID automático).
- Campo booleano `consultar: true`. Agrega `seguimiento: true` solamente para los navegadores autorizados a editar el seguimiento. El guardado de cotizaciones no depende de este permiso.
- Presiona Reintentar. El aviso desaparece si se cargan los registros.
- Si ya aplicaste las reglas de la versión Guardado Directo, no las cambies. El archivo Firebase-reglas-integracion.txt coincide con esa versión y se incluye únicamente como referencia. Si aún no se integró, incorpora el fragmento dentro de las reglas existentes (sin sustituir las demás colecciones ni duplicar funciones).
- El dashboard conserva su acceso habitual. Los importes y partidas de estos registros se editan desde el cotizador; los usuarios autorizados pueden actualizar estatus, comentarios y fecha de cierre desde la tabla.

Verificado con Firebase simulado; no se han modificado las reglas del proyecto real.
