# Pruebas de conformidad

Tras el [inicio rápido](/es/docs), comprueba el host JavaScript con los consumidores TypeScript y C#. Instala el SDK y runtime de .NET 10 y los requisitos de Native AOT para el último comando.

```sh
npm test
npm run cross
node conformance/cross.mjs node examples/minimal-consumer-ts/client.ts
bindings/dotnet/verify.sh
```

## Alcance comprobado

La versión 0.3.0 incluye 106 pruebas de Node y siete escenarios entre procesos con C#. La verificación en .NET cubre 29 tipos de mensajes, 120 casos válidos y 62 rechazos. Estas pruebas sintéticas no certifican un despliegue en producción.

[Matriz de compatibilidad completa](https://github.com/ValdtechSSO/SemaTrail/blob/0.3.0/CONFORMANCE.md)
