# JSON Schema · 0.7.0

Carga los siete esquemas Draft 2020-12 en el validador local. Registra cada archivo por su `$id` exacto y resuelve las referencias sin acceder a la red. Usa los enlaces de esta página para descargar los archivos. Los identificadores son claves de resolución y no requieren una etiqueta de Git publicada.

## Archivos de esquema

- [message.schema.json](/schemas/0.7.0/message.schema.json) — entrada y dirección
- [common.schema.json](/schemas/0.7.0/common.schema.json) — tipos compartidos
- [core.schema.json](/schemas/0.7.0/core.schema.json) — sesión y permisos
- [observe.schema.json](/schemas/0.7.0/observe.schema.json) — estado de la interfaz
- [catalog.schema.json](/schemas/0.7.0/catalog.schema.json) — funciones y procedimientos
- [guided.schema.json](/schemas/0.7.0/guided.schema.json) — órdenes y resultados
- [surface.schema.json](/schemas/0.7.0/surface.schema.json) — mensajes entre la interfaz y el controlador

## Valida un mensaje

El canal autenticado determina qué definición de `message.schema.json` debes usar. Comprueba los permisos y la revisión por separado. Un mensaje válido puede carecer de autorización.

| Emisor | Destinatario | Definición |
|---|---|---|
| Interfaz | Controlador | `#/$defs/surface` |
| Controlador | Interfaz | `#/$defs/controller` |
| Consumidor | Host | `#/$defs/consumer` |
| Host | Consumidor | `#/$defs/host` |

Tras el [inicio rápido](/es/docs), ejecuta las pruebas desde la raíz del repositorio.

```sh
node --test conformance/draft.test.mjs conformance/surface.test.mjs
```
