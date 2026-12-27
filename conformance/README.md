# Conformidad cruzada de SemaTrail 0.7.0

El banco local usa el [binding WebSocket](../transport-bindings/websocket-reference.md) y la aplicación sintética `fictional-saas`, build `demo-2`, en español. Requiere Node 24, un SDK capaz de compilar .NET 10 y su runtime. Las comprobaciones de formato pueden ejecutarse sin abrir puertos. Los procesos de referencia usan loopback y datos sintéticos.

```sh
npm ci --offline --ignore-scripts --no-audit --no-fund
node --test conformance/draft.test.mjs
npm test
npm run cross
node conformance/cross.mjs node examples/minimal-consumer-ts/client.ts
bindings/dotnet/verify.sh
```

Para preparar una caché vacía se puede omitir `--offline` la primera vez. El último comando necesita la cadena de herramientas nativa. Los siete esquemas se leen localmente. Los ejecutores Node y .NET usan validadores diferentes.

## Matriz de los procesos de referencia

| Cliente | Selección | Casos que verifica frente al productor JavaScript |
|---|---|---|
| C# | Core | readOnly, consentimiento simulado, pausa, reanudación, rechazo de estado, catálogo y propuestas, Stop |
| C# | Core + Observe | Lectura, cursor inválido, operaciones vacías y rechazo de catálogo y propuestas |
| C# | Core + Catalog | Alias, versión del mapa, relación entre función y procedimiento, rechazo de estado y propuestas |
| C# | Core + Observe + Catalog | Ambas lecturas y rechazo de Guided |
| C# | Guided con sus dependencias | Fragmentación UTF-8, otros identificadores, instancia, confirmación visual, espera y nueva lectura. Pérdida de resultado simulada y recuperación por identificador |
| TypeScript | Guided con sus dependencias | Contraste con [trazas](../examples/guided.jsonl), controles, casos adversos, paginación, revocación y recuperación |

Cada fila completada por el [ejecutor C#](Runner/Program.cs) imprime el escenario, la versión negociada, los perfiles concedidos, el modo y la confirmación de Stop. Un incumplimiento devuelve un código distinto de cero. Las pruebas no guardan credenciales ni manejadores.

## Comprobar otro extremo

Para probar un servidor compatible con la misma aplicación sintética y consentimiento automatizado, usa el ejecutor con su URL y una selección. Se admiten `core`, `observe`, `catalog`, `both`, `guided` y `lost-result`. Esta última prueba requiere que el servidor simule la pérdida de la primera respuesta terminal tras confirmar el resaltado. El receptor rechaza redirecciones, credenciales en la URL y conexiones sin TLS fuera de loopback. La variable opcional `SEMATRAIL_TOKEN` requiere WSS.

```sh
dotnet run --project conformance/Runner -c Release -- "$SEMATRAIL_URL" observe
```

Para probar otro consumidor lanza `node conformance/cross.mjs ejecutable argumento`. El lanzador agrega la URL local al final de los argumentos, sin pasar por un intérprete de comandos. Exige que el cliente termine correctamente y que el productor haya registrado un resaltado, una interacción simulada, una nueva lectura con el ámbito activo y Stop. La prueba externa comprueba lo que se observa en el canal. No puede demostrar cómo interpreta el cliente la evidencia.

El ejecutor comprueba una tarea concreta de un paso y páginas completas. El cliente TypeScript cubre también varias páginas y varios pasos. Los escenarios que inyectan errores alteran deliberadamente el comportamiento del servidor. La identidad y el consentimiento reales corresponden a la implementación del producto. La matriz se limita a estas pruebas y a este binding.
