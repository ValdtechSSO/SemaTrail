# JSON Schema · 0.3.0

Carga los seis archivos Draft 2020-12 en local con el `$id` exacto de cada documento. Los identificadores remiten a la etiqueta pública. El validador debe resolver las referencias sin conectarse a la red. Usa el rol del canal autenticado.

## Archivos de esquema

- [message.schema.json](/schemas/0.3.0/message.schema.json) — entrada y dirección
- [common.schema.json](/schemas/0.3.0/common.schema.json) — tipos compartidos
- [core.schema.json](/schemas/0.3.0/core.schema.json) — sesión y permisos
- [observe.schema.json](/schemas/0.3.0/observe.schema.json) — estado de la interfaz
- [catalog.schema.json](/schemas/0.3.0/catalog.schema.json) — funciones y procedimientos
- [guided.schema.json](/schemas/0.3.0/guided.schema.json) — órdenes y resultados

## Valida un mensaje

Desde la carpeta del protocolo, tras la [instalación](/es/docs), ejecuta las pruebas. Usa `#/$defs/consumer` o `#/$defs/host` en message.schema.json. La política de sesión y los permisos vigentes requieren comprobaciones adicionales.

```sh
node --test conformance/draft.test.mjs
```
