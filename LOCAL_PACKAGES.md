# SUI-12 · Probar SemaTrail sin publicar paquetes

[English](LOCAL_PACKAGES.en.md) · [Ejemplo TypeScript](bindings/typescript/consumer.ts) · [Contratos .NET](bindings/dotnet/README.md)

Las cuatro direcciones usan SemaTrail 0.5.0. Las versiones de los paquetes se numeran por separado. Todo lo que necesitas para instalar estas vistas previas se genera en `artifacts/sui-16`. El paquete npm lleva `private: true` y la compilación no envía paquetes a registros.

## 1. Crear los archivos

Desde la raíz del repositorio usa Node.js 24, npm, Python 3.11 o posterior, un SDK compatible con .NET 10 y el runtime .NET 10. El script usa las cachés de dependencias locales. Si es tu primera compilación, prepara las herramientas con `npm ci --ignore-scripts --no-audit --no-fund` y `dotnet restore bindings/dotnet/SemaTrail.Contracts`. Estos dos pasos iniciales pueden descargar dependencias.

```sh
npm run pack:local
(cd artifacts/sui-16 && shasum -a 256 -c SHA256SUMS)
```

El comando construye los dos paquetes, los instala en proyectos temporales y prueba una sesión contra el productor simulado. Si los archivos ya existen, compara su contenido con la nueva compilación y falla si cambia. Conserva el candidato anterior en otro directorio antes de generar una versión distinta.

## 2. Usar JavaScript o TypeScript

En una terminal Bash o Zsh desde la raíz, crea una aplicación vacía. Estas instrucciones usan la caché local de npm. Si falta alguna dependencia, puedes omitir `--offline` para descargarla. El SDK se instala desde el archivo local.

```sh
repo="$PWD"
mkdir -p artifacts/demo-node
cd artifacts/demo-node
npm init -y
npm install --offline --ignore-scripts --no-audit --no-fund "$repo/artifacts/sui-16/sematrail-core-0.5.0-preview.1.tgz"
./node_modules/.bin/sematrail validate --transcript "$repo/examples/guided.jsonl"
printf '%s' '{"type":"describeCapabilities","body":{"schemaVersion":"0.5.0","requestId":"r1"}}' | ./node_modules/.bin/sematrail validate --from consumer -
cd "$repo"
```

La primera prueba devuelve `valid: true` y 27 mensajes. La segunda valida un mensaje individual. Elige la dirección real de su canal autenticado. Un mensaje del consumidor enviado como `host` debe fallar. Los códigos de salida son 0 para éxito, 1 para datos inválidos y 2 para uso incorrecto o error de lectura.

### Probar el SDK conectado

Ejecuta estos comandos desde la raíz después de la instalación anterior. El productor usa una dirección local temporal. La prueba se cierra al terminar.

```sh
cp bindings/typescript/consumer.ts artifacts/demo-node/consumer.mts
node conformance/cross.mjs node artifacts/demo-node/consumer.mts
```

La demostración solicita «Añadir cliente». El host simula la autorización y la acción humana. El consumidor comprueba el estado de la interfaz y detiene la sesión. El resultado esperado es `OBSERVED` con `stopped: true`. El ejemplo termina antes de guardar datos. Para adaptar la consulta, el idioma y el servidor de confianza, consulta la [API del SDK](bindings/typescript/README.md).

## 3. Usar .NET

Desde la raíz crea una aplicación de consola e indica la carpeta de paquetes locales como origen.

```sh
dotnet new console -f net10.0 -o artifacts/demo-dotnet --no-restore
dotnet add artifacts/demo-dotnet package SemaTrail.Contracts --version 0.5.0-preview.1 --source "$PWD/artifacts/sui-16"
```

Sustituye el contenido de `artifacts/demo-dotnet/Program.cs` y ejecuta `dotnet run --project artifacts/demo-dotnet --no-restore`.

```csharp
using SemaTrail.Contracts;

var frame = SemaTrailJson.Write(new DescribeCapabilitiesBody("r1"), Sender.Consumer);
_ = SemaTrailJson.Read(frame, Sender.Consumer);
Console.WriteLine(frame);
```

El paquete .NET incluye los contratos y la serialización validada. El cliente WebSocket reutilizable de esta fase está en TypeScript.

## Alcance del validador

El validador comprueba dirección, versión, tipos de mensaje, claves duplicadas y límites con los seis esquemas locales. El modo de transcripción espera una sesión completa como las de [examples](examples), un objeto JSON por línea con `from` y `message`. Comprueba la negociación, la secuencia de autorización, las correlaciones, las revisiones de las propuestas, las acciones disponibles y el cierre. Admite hasta 8 MiB y 10 000 registros. El límite de un mensaje es 262 144 bytes.

Un resultado válido acredita solo los controles aplicados a esa entrada. Para evaluar una implementación real, revisa [la matriz de conformidad](CONFORMANCE.md). La herramienta no verifica la identidad, el consentimiento humano efectivo, los plazos del servidor ni los efectos reales en la aplicación. Usa ejemplos sintéticos o registros depurados.
