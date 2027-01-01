# Ejecuta tu primera sesión

Necesitas Git y Node.js 24. La demostración ejecuta un consumidor y una aplicación simulada en tu equipo. Pregunta cómo añadir un cliente y comprueba que se abra el editor. No necesitas cuenta ni clave de API.

[Prueba la guía en el navegador](/es/flow) para ver cómo se abre un formulario de contacto. Si prefieres ejecutar el ejemplo de un asistente externo en tu equipo, sigue estos pasos. Ambos usan SemaTrail 0.7.0.

## 1. Descarga el borrador público

```sh
git clone --branch main --depth 1 https://github.com/ValdtechSSO/SemaTrail.git
cd SemaTrail
npm ci --ignore-scripts --no-audit --no-fund
```

## 2. Inicia la demostración

```sh
npm run demo
```

Dos procesos se comunican por un WebSocket local. El host simula el consentimiento para una única superficie. Busca estos campos en el resultado.

```json
{ "outcome": "OBSERVED", "stopped": true }
```

La aplicación observó el editor abierto y la sesión terminó. Crear o guardar un cliente requeriría otra decisión humana. [Inspecciona los mensajes](/es/examples).

## 3. Prueba una interrupción

```sh
npm run demo -- timeout
```

El resaltado funciona pero el editor sigue cerrado. El resultado esperado es un tiempo de espera agotado y un código de salida 1. La integración debe indicar que falta evidencia y devolver el control a la persona.

## 4. Conecta una aplicación

Empieza con [Core y una superficie de lectura](/es/integration). Sigue la [negociación WebSocket](/es/websocket), valida los mensajes con los [siete esquemas locales](/es/schemas) y ejecuta las [pruebas de conformidad](/es/conformance). Revisa la [guía de seguridad](/es/security) antes de usar datos personales.

El consumidor externo ofrece `sematrail.consumer.v1` al abrir el WebSocket. Ese identificador describe cómo iniciar la conexión. Los cuatro emisores usan `schemaVersion: "0.7.0"` y el consumidor negocia la versión `0.7.0`.

## 5. Guía desde la aplicación

En el [canal de aplicación](/es/runtime), la interfaz y el controlador acuerdan las capacidades de la sesión. La [vista paso a paso del protocolo](/es/flow) permite comparar la primera pregunta con estado y sin él.

1. Si el controlador anuncia `stateOnQuestion`, la interfaz puede enviar un estado completo y vigente en el primer `userMessage`. Si falta o caduca y el controlador necesita observar la pantalla, solicita `getUiState`.
2. Si la interfaz ofrece `sequences` y el controlador admite `executeSequence` en modo guiado, una sola orden reúne `moveCursor`, `highlight`, `explain` y `waitForUser`. El texto puede aparecer mientras se mueve el cursor. La persona decide si pulsa el botón.
3. Si ambos acuerdan `stateAfterWait`, la interfaz puede adjuntar el nuevo estado al resultado de una espera correcta. El controlador comprueba la acción observada, la revisión y los permisos antes de continuar.

El [SDK de Node.js y los contratos .NET](/es/packages) se compilan desde el repositorio. Los paquetes de esta versión aún no se han publicado en npm ni NuGet.

Para integrar la ayuda en tu aplicación, consulta el [SDK de Interactive Assistance](https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK) y la [versión preliminar v0.1.0-preview.4](https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/releases/tag/v0.1.0-preview.4). La [guía de implementación](/es/implementations) muestra cómo conectar el widget, el host y el mapa de tareas.
