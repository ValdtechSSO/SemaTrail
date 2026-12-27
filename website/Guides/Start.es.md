# Ejecuta tu primera sesión

Necesitas Git y Node.js 24. La demostración ejecuta un consumidor y una aplicación simulada en tu equipo. Pregunta cómo añadir un cliente y comprueba que se abra el editor. No necesitas cuenta ni clave de API.

## 1. Descarga el borrador público

```sh
git clone --branch 0.3.0 --depth 1 https://github.com/ValdtechSSO/SemaTrail.git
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

Empieza con [Core y una superficie de lectura](/es/integration). Sigue la [negociación WebSocket](/es/websocket), valida los mensajes con los [seis esquemas locales](/es/schemas) y ejecuta las [pruebas de conformidad](/es/conformance). Revisa la [guía de seguridad](/es/security) antes de usar datos personales.
