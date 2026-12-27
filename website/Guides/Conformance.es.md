# Pruebas de conformidad

Tras el [inicio rápido](/es/docs), comprueba el host JavaScript con los consumidores TypeScript y C#. Instala un SDK compatible con net10.0, el runtime de .NET 10 y los requisitos de Native AOT para el último comando.

```sh
npm test
node website/tools/check-flow.mjs .
npm run cross
node conformance/cross.mjs node examples/minimal-consumer-ts/client.ts
bindings/dotnet/verify.sh
```

La prueba de la demo valida cuatro recorridos en español e inglés, con y sin estado inicial. El último comando verifica los contratos en .NET, con recorte y con Native AOT. Genera un archivo local para NuGet.

## Alcance comprobado

La versión 0.7.0 incluye 111 pruebas de Node y siete escenarios entre procesos con C#. La verificación en .NET cubre 29 tipos de mensajes, 120 casos válidos y 62 rechazos. El [canal de aplicación](/es/runtime) añade una prueba específica de los 15 tipos de mensaje de la interfaz. Estas pruebas sintéticas no certifican un despliegue en producción.

## Matriz de compatibilidad

| Host y consumidor | Perfiles | Qué se comprobó |
|---|---|---|
| JavaScript y C# | Core solo, con Observe, con Catalog y con ambos | Cuatro sesiones de lectura, pausas, límites y rechazo de propuestas de guía. |
| JavaScript y C# | Guided y sus dependencias | Fragmentación de UTF-8, cambios de identificador y recuperación de un resultado perdido. |
| JavaScript y TypeScript | Guided y sus dependencias | Guía, espera, cancelación, revocación, estado obsoleto, pérdida de eventos, paginación y cierre. |
| .NET y TypeScript en un entorno aislado | Guided y sus dependencias | Prueba independiente en Chromium con dos pestañas. Solo la autorizada recibió la guía. |

El productor de referencia simula el consentimiento. Estas pruebas no verifican la autenticación real ni las operaciones de negocio. Consulta los [ejemplos de mensajes](/es/examples) y las [comprobaciones para producción](/es/deployment).
