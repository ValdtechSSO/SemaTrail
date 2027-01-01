# SemaTrail 0.7.0 · Borrador

[Probar en vivo](https://sematrail.com/live/?lang=es) · [Integrar en mi app](https://sematrail.com/es/implementations) · [Editar con Studio](https://sematrail.com/es/implementations#studio) · [Contribuir](https://sematrail.com/es/community)

[Código de Contactos](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/README.es.md) · [Kit NetWasm 0.1.0-preview.4](https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/releases/download/v0.1.0-preview.4/SemaTrail.NetWasm-0.1.0-preview.4.zip) · [Studio 0.1.0-preview.1](https://github.com/ValdtechSSO/SemaTrail.Studio/releases/download/v0.1.0-preview.1/SemaTrail.Studio-portable-0.1.0-preview.1.zip)

[Recorrido del protocolo](https://sematrail.com/es/flow) · [Código de la web](https://github.com/ValdtechSSO/SemaTrail/tree/main/website)

La rama `main` contiene el borrador 0.7.0. Consulta la [documentación](https://sematrail.com/es/docs) y la demo de la misma versión. Los paquetes de prueba se generan en local.

El controlador puede admitir una observación completa en la primera pregunta guiada mediante `stateOnQuestion`. La guía puede aparecer mientras se desplaza el cursor. Ver [presentación y estado inicial](SPECIFICATION.md#immediate-presentation-and-first-question).

La capacidad opcional `stateAfterWait` permite devolver el estado confirmado con el resultado de una espera guiada. El controlador lo comprueba antes de reutilizarlo. Si falta o ha caducado conserva la lectura explícita. [0.7.0](SPECIFICATION.md#observation-on-wait-completion)

Una superficie guiada puede anunciar `sequences` para ejecutar un paso completo con una sola orden. Consulta [las secuencias y su verificación](SPECIFICATION.md#guided-sequences).

[English](README.en.md) · [Integración y migración](INTEGRATION.md) · [Conformidad](CONFORMANCE.md) · [Versión local](release/README.md) · [Paquetes locales y SDK](LOCAL_PACKAGES.md)

**SemaTrail es un protocolo abierto para guiar a una persona dentro de una aplicación.** Con su permiso, un asistente puede descubrir qué pasos ofrece la aplicación, señalar un control y esperar a que la persona actúe. La aplicación comprueba el resultado. La persona puede detener la guía en cualquier momento.

En la [demostración](#ejecutar-la-demostración), el asistente explica cómo añadir un cliente y comprueba si se abrió el diálogo. Funciona localmente con Node 24, sin claves ni servicios externos.

Este borrador admite cambios incompatibles. El código y los esquemas usan Apache 2.0 y la documentación usa CC BY 4.0 según las [licencias](LICENSING.md). Antes de integrar un sistema real, revisa el [modelo de amenazas](THREAT_MODEL.md) y la [guía de despliegue](DEPLOYMENT.md).

Consulta el [historial](CHANGELOG.md), la [gobernanza](GOVERNANCE.md), el [proceso de contribución](CONTRIBUTING.md) y el [canal de seguridad](SECURITY.md).

Esta carpeta contiene el contrato entre un consumidor autorizado y el host de asistencia. Se puede copiar por separado. La especificación normativa está en inglés y los ejemplos usan textos de una aplicación ficticia en español. Incluye una demostración por WebSocket entre dos procesos en el mismo equipo. Tanto la interfaz como el consentimiento son simulados.

1. Lee la [especificación](SPECIFICATION.md) para conocer roles, estados, permisos, errores y reglas de los cuatro perfiles.
2. Consulta la [referencia WebSocket](transport-bindings/websocket-reference.md) para distinguir la conexión del consumidor de la conexión de la interfaz.
3. Carga los siete documentos de [schemas/0.7.0](schemas/0.7.0) en un validador JSON Schema Draft 2020-12. Usa los identificadores de los archivos como claves locales. La entrada es [message.schema.json](schemas/0.7.0/message.schema.json). Valida además la dirección con `#/$defs/consumer`, `#/$defs/host`, `#/$defs/surface` o `#/$defs/controller`. Ver la [sesión de interfaz](conformance/surface.jsonl).
4. Recorre [guided.jsonl](examples/guided.jsonl). Cada línea contiene el emisor y un mensaje. Sólo se transmite el contenido de `message`. La conexión autenticada determina el emisor.

## Primer recorrido

La persona autoriza una pestaña de Clientes. El consumidor obtiene una tarea del catálogo, recupera el procedimiento y propone señalar Nuevo cliente. El host confirma el efecto visual en la revisión 67. La apertura sólo se considera observada al recibir la condición `scopeActive` y comprobar el diálogo en la revisión 71. La guía se detiene antes de introducir datos.

| Ejemplo | Qué comprobar |
|---|---|
| [guided](examples/guided.jsonl) | Descubrimiento, consentimiento, estado, procedimiento, resaltado, explicación, espera, observación y Stop |
| [timeout](examples/timeout.jsonl) | El mismo resaltado tiene éxito pero el diálogo no se abre. La espera vence. |
| [denied](examples/denied.jsonl) | Consentimiento denegado sin sesión, datos de interfaz ni catálogo |
| [stale](examples/stale.jsonl) | El estado cambió antes de la orden. El consumidor consulta de nuevo y se detiene. |
| [controls](examples/controls.jsonl) | Consulta de resultado, cancelación, pausa, reanudación, recuperación y revocación |
| [catalog](examples/catalog.jsonl) | Catálogo paginado en modo de sólo lectura sin acceso a la interfaz |
| [Mensajes rechazados](conformance/invalid.jsonl) | Ejemplos con nombre, dirección pretendida y motivo de rechazo indicado por el nombre |

Los identificadores de los ejemplos son ilustrativos. No reutilizar los valores de sesión en un despliegue. El [extracto 1.0](transport-bindings/legacy-1.0.jsonl) conserva mensajes seleccionados de la interfaz anterior para verificar el rechazo en las cuatro direcciones. Incluye saltos en la secuencia.

## Ejecutar la demostración

Con Node.js 24 desde esta carpeta, instala las dependencias de desarrollo y ejecuta la demostración. Si la caché de npm está preparada puedes añadir `--offline` a `npm ci`. Las conexiones de la prueba usan exclusivamente la interfaz local. Los identificadores versionados de los esquemas se resuelven desde los siete archivos incluidos.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run demo
npm test
```

El [lanzador](conformance/run.mjs) inicia el [productor JavaScript](examples/minimal-producer/server.mjs) en un puerto libre de 127.0.0.1. El [consumidor TypeScript](examples/minimal-consumer-ts/client.ts) recibe su URL en otro proceso. Comparten el [validador de formato](transport-bindings/validate.mjs) y los esquemas públicos. Cada uno mantiene sus propios estados y decisiones. El consumidor desconoce el escenario elegido y no importa código del productor. El resultado muestra los tipos de mensajes en orden, sin identificadores de sesión ni contenido de la interfaz.

El recorrido normal devuelve `OBSERVED` y `stopped: true`. El consumidor busca «Añadir cliente» en español y exige una coincidencia inequívoca. Descubre los pasos y objetivos mediante el protocolo. Comprueba las operaciones efectivas antes de señalar, solicita la explicación si está disponible y espera. Ante `scopeActive` exige el evento y una revisión posterior con el ámbito activo. Ante `activated` exige la activación del objetivo del paso y vuelve a leer el estado. Una activación no acredita que el producto haya guardado los datos.

El simulador termina al abrir el diálogo. El mismo archivo TypeScript ejecuta la secuencia completa de la aplicación de prueba, que además incluye Nombre y Guardar. Solo la persona rellena el formulario y solicita el guardado.

Para ejecutar cada extremo a mano, inicia `npm run producer -- guided`. En otra terminal ejecuta `npm run consumer -- URL` sustituyendo URL por la dirección impresa. Detén el productor manual con Ctrl+C. El lanzador automático cierra ambos procesos al terminar. Para un host de prueba distinto, el consumidor acepta una URL WSS y una credencial opcional mediante la variable de entorno `SEMATRAIL_TOKEN`. La demostración local nunca necesita credenciales.

### Escenarios reproducibles

Los casos negativos devuelven código de salida 1 al ejecutarlos individualmente. La suite exige ese rechazo y comprueba la secuencia de mensajes.

| Comando | Resultado esperado |
|---|---|
| `npm run demo -- changed` | Se descubre otro procedimiento, con identificadores y objetivo de instancia distintos. |
| `npm run demo -- denied` | Permiso denegado. No se divulgan sesión, estado ni catálogo. |
| `npm run demo -- stale` | La revisión cambió. Se vuelve a leer el estado y se termina sin repetir la propuesta. |
| `npm run demo -- render` | Tras un evento confirmado, el render invalida la lectura. Se repite solo esa lectura una vez. |
| `npm run demo -- unstable` | La segunda lectura también queda obsoleta. El consumidor se detiene sin repetir la orden. |
| `npm run demo -- timeout` | El resaltado tuvo éxito. El diálogo sigue cerrado y la espera vence. |
| `npm run demo -- false-success` | El productor simula un resultado incorrecto. La lectura final impide continuar. |
| `npm run demo -- pending --cancel-on-wait` | Se acepta la cancelación, se recibe el resultado de la espera original y se solicita Stop. |
| `npm run demo -- late-result --stop-on-wait` | Stop se cruza con un resultado tardío. Se descarta el resultado y se verifica el fin de sesión. |

### Qué verifica la suite

`npm test` comprueba los tipos de TypeScript, los [ejemplos estáticos](conformance/draft.test.mjs) y el [intercambio por WebSocket](conformance/socket.test.mjs). Esta última prueba compara las secuencias con los ejemplos y también abre conexiones independientes para comprobar rechazos, exclusión, reintentos y consultas de resultado. Para comprobar solo los documentos sin abrir puertos usa `node --test conformance/draft.test.mjs`.

El simulador representa una superficie, un idioma y una tarea con un solo paso. Admite sesiones de lectura y la combinación Guided con sus dependencias. Los casos que inyectan fallos incumplen deliberadamente alguna regla para probar al consumidor. Las pruebas del navegador y del consentimiento pertenecen al producto. Tras una interrupción el consumidor de ejemplo termina su sesión y necesita una nueva autorización para volver a guiar. Esta demostración no certifica el cumplimiento de todos los perfiles.

## Conformidad cruzada

Ejecuta `npm run cross` para probar por WebSocket el productor JavaScript con el cliente de prueba C#. La [matriz de perfiles y guía para otros clientes y servidores](conformance/README.md) describe sus límites. El consumidor TypeScript vuelve a consultar el estado ante saltos, duplicados o una petición de resincronización. Termina la guía sin repetir órdenes.

## Contratos de referencia para .NET

El [paquete de contratos](bindings/dotnet/README.md) es opcional. Se compila de forma independiente, con los mismos esquemas y ejemplos que consume la prueba de Node. Ejecuta `bindings/dotnet/verify.sh` desde la raíz para comprobar la serialización, el recorte de código y Native AOT. La versión preliminar del paquete y la versión de los mensajes tienen ciclos independientes.
