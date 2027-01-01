## Ejecuta Contactos

| Aplicación | SDK | Estado |
| --- | --- | --- |
| [Demo de gestión](/live/?lang=es) | 0.1.0-preview.4 | En producción |

La demo abre Contactos con el widget oficial. Pulsa el icono naranja de ayuda y pregunta «¿Cómo creo un empleado?». La guía te mostrará el menú y los campos de la ficha. También puedes crear clientes y artículos, ordenar columnas, buscar y editar. Usa datos ficticios. Al recargar se recuperan los registros originales.

Elige **Usar panel personalizado** para cambiar la presentación sin perder los registros de la pestaña. **Usar widget oficial** vuelve a la vista inicial. En la web, la voz empieza apagada. El altavoz usa una voz local disponible. El widget oficial usa los controles de voz y dictado del SDK. [Un adaptador](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Client/BrowserVoice.cs) los conecta con las voces del dispositivo. Para dictar, pulsa el micrófono y confirma la descarga de TinyASR. Revisa el borrador antes de enviarlo. La guía recibe la pregunta enviada y el audio permanece en el dispositivo.

La aplicación usa el tema Modern de DnetNetWasmUI con los colores de SemaTrail. El grid y el panel lateral (`Client/DirectoryGrid.cs`) usan `BlgGrid` y `DnetFloatingPanel` dentro de `DesktopLayout`. La descarga independiente funciona en modo texto y obtiene el tema durante la compilación.

[Descargar el ejemplo](/downloads/SemaTrail.Contacts.zip) · [SHA-256](/downloads/SemaTrail.Contacts.zip.sha256)

SemaTrail 0.7.0 (borrador) · [SDK NetWasm 0.1.0-preview.4](https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/releases/download/v0.1.0-preview.4/SemaTrail.NetWasm-0.1.0-preview.4.zip) · NetWasm.Sdk 0.18.1 · NetWasm.UI 0.25.0 · DnetNetWasmUI `9483396`.

Usa un directorio nuevo, Bash, Git, curl, unzip, shasum, .NET SDK 11.0.1xx y ASP.NET Core Runtime 10. Ejecuta estos comandos desde el ejemplo descomprimido. La primera compilación descarga dependencias públicas desde GitHub y NuGet.org. Los controles Dnet se compilan por separado bajo su propia licencia.

```bash
curl -fL 'https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/releases/download/v0.1.0-preview.4/SemaTrail.NetWasm-0.1.0-preview.4.zip' -o kit.zip
echo '721f7fee4889cace69ac16944f5695537c12ae41eff04888b6133446e3e1f289  kit.zip' | shasum -a 256 -c -
unzip -q kit.zip -d kit
(cd kit && shasum -a 256 -c SHA256SUMS && bash get-controls.sh)
bash build-reference.sh "$PWD/kit"
ASPNETCORE_URLS=http://127.0.0.1:5469 dotnet artifacts/reference/Reference.dll
```

Abre `http://127.0.0.1:5469/live/?lang=es`. Abre la ayuda y pregunta «¿Cómo creo un contacto?». Debería señalarse el botón. Púlsalo, escribe un nombre y un correo ficticios, pulsa Tab tras cada campo y guarda. Añade `&role=reader` a la URL y comprueba que ya no puedes crear contactos. El ejemplo local usa solo texto. Al recargar se restablecen los contactos.

## Del clic al código

[Conectar](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Client/Program.cs) · [WebSocket y permisos](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Public/LiveDemo.cs) · [Selección de la guía](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/StudioBridge/StudioBridge.cs) · [Nuevo contacto](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Client/App.nwui#L58) · [Nombre](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Client/App.nwui#L172) · [Correo](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Client/App.nwui#L173) · [Guardar](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Client/App.cs#L193) · [Búsqueda y filtros](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Client/App.nwui#L64) · [Favoritos](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Client/App.nwui#L76)

:::exchange

Para tu aplicación, parte de `integrate.patch` en el kit. En el cliente registra la guía después de `AddDnet` y monta un único widget en el layout. En el servidor registra la ruta después de autenticar. `resolveSession` representa tu función que comprueba identidad, organización y permisos. Usa la misma aplicación, versión e idioma en ambos extremos. El ejemplo del kit está en español.

```csharp
// Client
services.AddLocalGuide(origin, "desk", "1", "es-ES");
// Layout
var outlet = new DnetAssistanceOutlet();
// Server
app.MapLocalGuide(origin, "guide", "desk", "1", "es-ES",
    "contacts.create", resolveSession);
```

## Studio

[Studio portable 0.1.0-preview.1](https://github.com/ValdtechSSO/SemaTrail.Studio/releases/download/v0.1.0-preview.1/SemaTrail.Studio-portable-0.1.0-preview.1.zip) · [Descargar guía editable](/downloads/contacts.json) · [Seleccionar y recuperar una edición](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/README.es.md)

Descomprime el editor portable, ejecuta `bash start.sh --empty` desde esa carpeta con ASP.NET Core 11 y entra como `editor` con la contraseña temporal de la terminal. Importa `contacts.json`, edita la primera instrucción en ambos idiomas y mueve el correo antes del nombre. Valida, simula y elige solo texto. Para probar el cambio en tu propio host sigue los pasos de selección y recuperación del ejemplo.

**Comprobaciones de despliegue**. Recorrido de texto verificado en Chromium y WebKit. El módulo Live.wasm pesa unos 4,2 MiB sin compresión. La voz depende del dispositivo. Usa HTTPS y conserva el cambio a WebSocket en `/live/assistance` por WSS. Sustituye el rol ficticio por permisos de servidor. Para edición compartida consulta la sección de publicación desde Studio. Compara los bytes transferidos por Live.wasm y el modelo opcional en Red. Consulta las desconexiones en Diagnóstico de la prueba antes de reintentar.

## Elige la arquitectura

Empieza con una tarea pequeña. En Contactos, la persona pregunta «¿Cómo creo un contacto?». La guía debe encontrar el botón correcto, esperar a que la persona lo pulse y reconocer que se abrió el editor. **Ese es el primer resultado verificable.** Guardar el contacto pertenece a otro paso y exige los permisos del producto.

| Componente | Qué recibe y qué devuelve |
| --- | --- |
| Functional Map | Roslyn analiza el código C#. El extractor relaciona las plantillas y los recursos con acciones y controles. Genera el mapa técnico y la descripción de la interfaz. |
| Studio y PostgreSQL | Studio recibe las fuentes, permite revisar pasos y grabaciones y publica una edición. El host lee el mapa y los audios aprobados. También puedes distribuir archivos locales sin Studio. |
| Aplicación · `surface` | El widget envía la pregunta y el estado visible. Recibe indicaciones, señala el control y devuelve el resultado observado tras el clic. |
| Host · `controller` | Comprueba la sesión y la compatibilidad de `controls.json` con el mapa. El intérprete léxico identifica la tarea. El host valida cada paso antes de enviar la orden por WSS. |
| `ProcedureAgent` | Compara el estado observado con la guía. Propone el siguiente paso, pide una aclaración o indica que se ha cumplido el objetivo. Puede funcionar sin un modelo de IA. |
| API del producto | Devuelve la identidad y los permisos vigentes al host. Recibe las operaciones de negocio desde la aplicación y comprueba si el usuario puede realizarlas. |
| Voz y dictado | El servicio de narración entrega el audio aprobado para la orden. El servicio de dictado devuelve un borrador editable. Ambos usan HTTPS y requieren autorización independiente. |
| Agente externo | Con consentimiento, recibe un catálogo limitado y propone acciones al host mediante `sematrail.consumer.v1`. |

**Si quieres ayuda dentro de tu aplicación**, conecta la interfaz al controlador. El widget y el asistente integrado comparten una conexión de aplicación. **Si necesitas que un tercero guíe al usuario**, añade el canal de consumidor después de probar el recorrido integrado.

SemaTrail 0.7.0 es el borrador del protocolo. Sus paquetes públicos de desarrollo incluyen contratos y herramientas. Nuestra implementación de referencia añade el SDK Interactive Assistance, NetWasm.UI, DnetNetWasmUI, Functional Map y, si quieres edición central, Studio. Con otro framework puedes implementar la superficie siguiendo el [canal de aplicación](/es/runtime).

## Ejecuta la base

### Prueba pública con Node.js

Con Git y Node.js 24 puedes comprobar el intercambio sin cuentas, micrófono ni claves de IA. Ejecuta en una carpeta vacía.

```sh
git clone --branch main --depth 1 https://github.com/ValdtechSSO/SemaTrail.git
cd SemaTrail
npm ci --ignore-scripts --no-audit --no-fund
npm run demo
```

El productor simula el consentimiento y la interacción. Busca `"outcome": "OBSERVED"` y `"stopped": true`. El ejemplo usa «Añadir cliente». La [demo visual de Contactos](/es/flow) muestra el lado de la interfaz.

### Kits de desarrollo

Para generar los paquetes locales instala también Python 3.11 o posterior, un SDK compatible con .NET 10 y el runtime .NET 10. Desde la raíz de `SemaTrail`, en Bash o Zsh, ejecuta lo siguiente.

```sh
dotnet restore bindings/dotnet/SemaTrail.Contracts
npm run pack:local
(cd artifacts/sui-18 && shasum -a 256 -c SHA256SUMS)
```

- **.NET**. `SemaTrail.Contracts` contiene los tipos y el códec `SemaTrailJson`. Usa `SemaTrail.Contracts.Runtime` para la interfaz y el controlador. El siguiente comando sirve para un proyecto nuevo de prueba.
- **TypeScript y Node.js**. `@sematrail/core` ofrece `encode`, `decode`, el cliente `runGuide` y el validador de transcripciones. En el apartado del agente externo instalarás el archivo local.

```sh
dotnet new console -f net10.0 -o artifacts/demo-dotnet --no-restore
dotnet add artifacts/demo-dotnet package SemaTrail.Contracts \
  --version 0.7.0-preview.1 --source "$PWD/artifacts/sui-18"
```

Reemplaza `artifacts/demo-dotnet/Program.cs` por este ejemplo y ejecuta `dotnet run --project artifacts/demo-dotnet --no-restore`. Verás el primer mensaje de una pestaña. La dirección del emisor la determina la conexión autenticada.

```csharp
using SemaTrail.Contracts;
using SemaTrail.Contracts.Runtime;

var start = new SessionStart {
    SessionId = "demo", AppId = "contacts", AppVersion = "1",
    Locale = "es-ES", RequestedMode = AssistanceMode.Guided,
    Sequences = true, StateAfterWait = true
};
var json = SemaTrailJson.Write(start, Sender.Surface);
_ = SemaTrailJson.Read(json, Sender.Surface);
Console.WriteLine(json);
```

### Solución base con NetWasm

El [SDK de Interactive Assistance](https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK) es público. Esta guía usa la [versión preliminar v0.1.0-preview.4](https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/releases/tag/v0.1.0-preview.4), que incluye el código fuente, un manifiesto y las sumas SHA-256. El kit incluye los paquetes. Para compilar desde fuentes, sigue estos pasos.

Abre una terminal en una carpeta vacía con Git, Bash, el SDK de .NET 11.0.1xx y el runtime de .NET 10. El primer bloque descarga la revisión compatible de SemaTrail y prueba el núcleo y el protocolo.

```sh
git clone --branch v0.1.0-preview.4 --depth 1 https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK.git
cd DnetInteractiveAssistance.SDK
deps="$(mktemp -d)"
tools/bootstrap.sh core "$deps"
```

Para incluir la interfaz, revisa los [requisitos y licencias de NetWasm y Dnet](https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/blob/v0.1.0-preview.4/README.es.md#ejecutar-la-aplicación). En la misma terminal, descarga la revisión compatible de Dnet, compila los paquetes y abre el ejemplo.

```sh
tools/bootstrap.sh full "$deps"
cat artifacts/sdk-version
tools/run-sample.sh
```

Abre el ejemplo local en `http://127.0.0.1:5199/login/editor`, pulsa **Ayuda** y pregunta «¿Cómo creo un cliente?». Detén el servidor con Ctrl+C. Añade `artifacts/local-nuget` al `NuGet.config` de tu solución y fija todos los paquetes de asistencia a la versión que indica `artifacts/sdk-version`. Con Chromium de Playwright instalado, ejecuta `tests/run-guide.sh` para probar `samples/guided` en ambos idiomas.

## Conecta tu interfaz

Elige una de estas dos formas de montar la ayuda. Mantén un solo panel por pestaña.

### Widget separado

El cliente carga el panel bajo demanda y el servidor de ayuda distribuye la guía. Dentro de un `ItemGroup` del proyecto NetWasm.UI marca las plantillas para que el localizador sepa qué vista está viendo.

```xml
<AdditionalFiles Update="**\*.nwui"
  NwUiElementAttributes="data-ia-view=&quot;%(Filename)&quot;" />
```

Para la prueba local, arranca el host del siguiente apartado. Después de iniciar tu aplicación, con `<html lang="es-ES">`, carga el módulo desde el origen fijo de desarrollo.

```js
import("http://127.0.0.1:5310/help.mjs")
  .catch(() => console.warn("Ayuda no disponible"));
```

El módulo lee `help.json` y los estilos. Al abrir la ayuda carga el motor WebAssembly. El archivo `controls.json` conecta los controles con el mapa. Puedes cambiar el color y la posición en `theme.css`. En producción usa la ruta HTTPS de tu propia sesión autenticada.

### Componentes integrados

Si ya registras controles en Dnet, añade `Dnet.NetWasm.Assistance` e `InteractiveAssistance.Browser.NetWasm` al cliente. En el arranque de `samples/minimal/Program.cs` encontrarás el montaje completo. Adapta este fragmento a tu colección de servicios y a tu dirección WSS autenticada.

```csharp
using Dnet.NetWasm.Assistance;
using InteractiveAssistance.Browser.NetWasm;

services.AddDnetAssistance(options => {
    options.AppId = "contacts";
    options.AppVersion = "1";
    options.Locale = "es-ES";
    options.Connect = async ct =>
        await BrowserWebSocketChannel.ConnectAsync(
            new Uri("wss://app.example/assistance"), ct);
});
```

Monta `DnetAssistanceOutlet` junto a `DnetOverlay` y enlaza `_content/Dnet.NetWasm.Assistance/assets/assistance.css`. Declara el ámbito con `DnetAssistance.ProvideScope("contacts")`. En el botón usa `Assistance = new() { Id = "new", Label = () => "Nuevo contacto" }`. Cuando se monte el editor, cambia el ámbito a `editor`. Conserva los identificadores al traducir la pantalla y evita enviar valores de campos o identificadores de clientes.

## Construye el mapa

:::pipeline

Desde `DnetInteractiveAssistance.SDK` puedes repetir el proceso con el ejemplo de procesos. Ejecuta los bloques en la misma terminal. `analyze` genera el mapa de la compilación, `surface` extrae las acciones y `guide` valida los pasos y genera los localizadores.

```sh
dotnet build functional-map/src/FunctionalMap.Cli
fm() { dotnet functional-map/src/FunctionalMap.Cli/bin/Debug/net11.0/functionalmap.dll "$@"; }
app=samples/guided
out=artifacts/guide-lab
mkdir -p "$out/product"
rev=$(git rev-parse --short HEAD)
fm analyze --project "$app/Guided.csproj" --repo . --app guided \
  --version 1 --revision "$rev" --out "$out/map.json"
fm surface --project "$app/Guided.csproj" --repo . --app guided \
  --revision "$rev" --texts "$app/Texts.resx" --out "$out/surface.json"
fm guide --surface "$out/surface.json" --guide "$app/guia.json" \
  --targets "$out/product/controls.json" --map "$out/map.json" \
  --out "$out/product/map.json"
```

En la ejecución de referencia el analizador encontró 14 acciones. La guía explicó 12 y justificó las dos omisiones. Revisa cualquier punto pendiente antes de publicar tu propia guía.

Abre `samples/guided/guia.json`. Este fragmento de `steps` indica por qué el botón puede faltar. Cuando adaptes la tarea a Contactos, copia las claves de acción **de tu propia superficie**. El identificador de una acción extraída puede diferir del identificador de un control registrado a mano.

```json
{
  "action": "Board/OpenEditor",
  "canIntroduce": true,
  "explain": "Pulsa «Nuevo proceso».",
  "when": "Aparece en la pestaña «Plantillas»."
}
```

Sustituye el proyecto, `--repo`, `--app`, `--version`, los recursos y la revisión por los del producto. Añade `--server ruta/Api.csproj` a `surface` para rastrear las operaciones del servidor. En la guía define `appId`, `locale`, `views` y `tasks`. Cada tarea tiene un identificador, título, alias, objetivo, pasos y resultado. Describe los controles deshabilitados con `disabled` y solo marca `optional` cuando sea posible continuar sin realizar el paso.

### Prueba el widget en local

Compila e inicia el host de desarrollo desde la raíz del SDK. El puerto de tu aplicación debe coincidir con `--Origin`. Este host usa una identidad local de prueba.

```sh
tools/build-widget.sh
dotnet build tools/local-host -c Release
dotnet tools/local-host/bin/Release/net10.0/LocalHost.dll \
  --Map "$out/product/map.json" --Product "$out/product" \
  --Widget artifacts/widget --Origin http://localhost:4899 \
  --urls http://127.0.0.1:5310
```

En una segunda terminal desde la raíz del SDK sirve la aplicación de ejemplo.

```sh
dotnet publish samples/guided -c Release
python3 -m http.server 4899 --bind 127.0.0.1 \
  --directory samples/guided/bin/Release/net10.0-netwasm/publish
```

Abre `http://localhost:4899`, pulsa «Ayuda» y pregunta «¿Cómo creo un proceso?». Sigue la indicación «Abre “Procesos” en el menú». Comprueba que se ilumina «Plantillas» antes de «Nuevo proceso». Si cambias de puerto, actualiza tanto el origen permitido como la URL del módulo.

## Implementa el host

Usa `InteractiveAssistance.Host` e `InteractiveAssistance.Agent`. Añade `InteractiveAssistance.FunctionalMap.Postgres` si consumes un mapa central. La aplicación conserva su propia API de negocio. Estas rutas ilustran el adaptador de la solución base y puedes cambiarlas en tu despliegue.

1. **Crea la sesión.** Tras iniciar sesión en el producto, envía `POST /session` por HTTPS. Resuelve usuario, organización, permisos y caducidad en el servidor. Para esta pestaña selecciona la edición compatible con la aplicación, la compilación, el idioma y la huella de los controles.
2. **Vincula la pestaña.** Devuelve un identificador opaco y una cookie segura de sesión. El cliente carga `/s/{id}/help.mjs` del servicio verificado. Comprueba el origen y la cookie antes de aceptar `/s/{id}/assistance` por WSS. Mantén las credenciales fuera de URL y registros.
3. **Abre una conversación.** Reconstruye `AuthorizedSession` a partir de los permisos actuales, crea una superficie por conexión y vincula su cancelación al cierre y a la revocación.

### Adaptador de ASP.NET Core

Añade este archivo a un proyecto web .NET 10 con `InteractiveAssistance.Host`, `InteractiveAssistance.Agent` e `InteractiveAssistance.FunctionalMap.Contracts` de la misma compilación local. Lee una guía de texto revisada desde disco. Mantén `map.json` y `controls.json` juntos fuera del directorio público.

:::sample

Crea el host una vez por organización y edición. Obtén la huella esperada del manifiesto de despliegue de confianza. Para la muestra usa la aplicación `guided`, versión `1`, idioma `es-ES` y el SHA-256 de `artifacts/guide-lab/product/controls.json`. Este fragmento muestra el montaje equivalente para Contactos.

```csharp
using InteractiveAssistance.Host;

var guide = new GuideHost(
    new GuideDeployment(tenantId, "contacts", "1", "es-ES", controlsSha256),
    "https://app.example", guideFolder);

app.UseWebSockets();
app.MapGet("/assistance", async (HttpContext http) => {
    var grant = await access.ForTabAsync(http);
    if (grant is null) {
        http.Response.StatusCode = 403;
        return;
    }
    var user = new AuthorizedSession(
        grant.UserId, grant.TenantId, grant.Rights);
    await guide.ConnectAsync(http, user, grant.Revoked);
}).RequireAuthorization();
```

`access.ForTabAsync` representa código de tu producto. Configura la autenticación y autorización de ASP.NET Core. Comprueba la cookie, el vínculo con la pestaña y la pertenencia actual a la organización con tu API. Devuelve un conjunto de permisos y una señal de cancelación vinculada a la caducidad, la salida del usuario y la revocación de permisos. El ejemplo usa la negociación WebSocket de HTTP/1.1. Configura el proxy para reenviarla.

El archivo implementa el canal de aplicación. Para el widget separado sirve también sus recursos, `help.json`, `theme.css` y el `controls.json` correspondiente en la ruta de la pestaña. Consulta las rutas estáticas de `tools/local-host/Program.cs`. Sustituye la identidad local de prueba por tu propio manejador autenticado.

> Prueba «Detener → volver a preguntar». Al terminar una conversación revoca sus permisos de medios y libera la superficie anterior. Para la siguiente pregunta verifica el acceso y abre una superficie nueva. Al cerrar sesión o cambiar de organización invalida la pestaña completa.

## Inspecciona la sesión

Alterna la captura inicial y selecciona una flecha para leer el mensaje que viaja por el canal. El ejemplo usa datos ficticios de la [demo de Contactos](/es/flow).

:::trace

- `sessionStart` ofrece las capacidades. `sessionReady` fija el modo y los comandos disponibles. Si falta el catálogo, ofrece ayuda manual.
- Con `stateOnQuestion` puedes adjuntar el estado actual a la pregunta. Si falta o está incompleto, solicita `getUiState`. Con `executeSequence` autorizado puedes agrupar movimiento, resaltado, explicación y espera. Conserva las órdenes individuales como alternativa.
- `commandAcknowledged` confirma recepción. Correlaciona `commandResult` por `commandId` y `sequence`. Con `stateAfterWait` comprueba que la revisión observada contiene el ámbito `editor`. Si la evidencia no basta, actualiza el estado antes de avanzar.

## Publica desde Studio

Puedes distribuir archivos versionados con el host o usar [SemaTrail Studio](https://github.com/ValdtechSSO/SemaTrail.Studio) para revisar y publicar una edición compartida. En el segundo caso, conserva los datos de negocio en el producto y concede al host acceso de lectura al catálogo publicado.

### Contactos con edición compartida

1. Ejecuta `dotnet Studio.Server.dll` desde la carpeta portable, con `Samples=false`, una base PostgreSQL exclusiva en `ConnectionStrings__Studio` y usuarios de prueba. El lanzador `start.sh` aísla la configuración local. No carga esa conexión.
2. Antes de iniciar Studio, genera con `dotnet artifacts/reference/Reference.dll contract` las tres entradas de configuración de la aplicación. Define la misma organización en el host y la terminal de gestión con `TRAIL_TENANT`. Importa el proyecto y prepara y selecciona la edición en un host de prueba.
3. Comprueba los dos idiomas. Con una cuenta limitada de tipo `adapter` ejecuta `bridge verify "$ID"` y activa la edición en Studio. Arranca el host compartido con `TRAIL_SHARED=1`, el mismo estado privado y la cuenta adaptadora. Conserva la edición anterior para revertir. Sigue el [recorrido completo](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/STUDIO.md).

### Registra el producto

Para el mapa compartido de un idioma usa una base con las migraciones de Functional Map aplicadas. Desde `src/Studio.Server` en desarrollo, inspecciona el mapa técnico, la superficie del cliente, la superficie enriquecida con la API y la guía. Sustituye las rutas por las de tus archivos. El segundo comando escribe el borrador en la base configurada.

```sh
export DOTNET_ENVIRONMENT=Development
studio=bin/Release/net11.0/Studio.Server.dll
dotnet "$studio" --inspect-draft map.json client.json client-api.json guia.json
dotnet "$studio" --register-draft map.json client.json client-api.json guia.json
```

En Studio abre el borrador desde el catálogo central. Resuelve los problemas de **Validar**. En **Entrega** comprueba que aparece **Mapa compartido**, pulsa **Comprobar mapa** y después **Activar**. Abre otra pestaña para verificar la publicación. El adaptador compartido activa un idioma por aplicación y versión. Para entregas bilingües utiliza la exportación o el adaptador HTTP.

### Narración y dictado opcionales

Compila el widget con `IA_NARRATION=true` o `IA_DICTATION=true` antes de `tools/build-widget.sh`. Usa ambos indicadores para incluir las dos funciones. Publica cada combinación en su propio directorio.

- **Narración.** Añade `InteractiveAssistance.Narration.AspNetCore` y un lector de clips. Aprueba cada uso por texto, idioma, voz y paso. En Studio elige los audios aprobados y deja el resto en texto. Revisa la toma si cambia la frase. La voz empieza apagada y no se descarga ningún clip hasta que la persona la activa.
- **Dictado.** Añade `InteractiveAssistance.Transcription.AspNetCore` y conecta el servicio de transcripción autorizado por el producto. Pide permiso al pulsar «Dictar», envía el audio al terminar y deja editar o cancelar el borrador antes de enviar la pregunta.

Antes de importar `help.mjs` registra solo las funciones disponibles. Este ejemplo supone que el producto no graba por su cuenta. El adaptador privado `session` debe solicitar una prueba nueva a `NarrationEndpoint.IssueProof` o `DictationEndpoint.IssueProof` para la superficie activa. Vincula cada prueba de dictado a su intento e idioma.

```js
const app = { appId: "contacts", appVersion: "1" };
globalThis[Symbol.for("interactiveassistance.narration")] = {
  ...app, endpoint: "/assistance/voice",
  proof: signal => session.voiceProof(signal)
};
globalThis[Symbol.for("interactiveassistance.dictation")] = {
  ...app, endpoint: "/assistance/dictation", applicationRecords: false,
  proof: (id, locale, signal) => session.dictationProof(id, locale, signal)
};
```

Si la aplicación también graba, usa `applicationRecords: true` y comparte el coordinador del micrófono. Los canales de medios requieren autorizaciones propias. Si falta un clip, mantén la instrucción visible. El audio y las credenciales del proveedor quedan fuera de los mensajes SemaTrail.

## Conecta un agente externo

Solo si tu producto ofrece acceso a terceros, configura `SemaTrailOptions` en el host, limita las funciones y proporciona una interfaz de consentimiento para una pestaña. Comprueba la identidad del agente y del usuario, y ofrece únicamente `sematrail.consumer.v1` en ese canal. El consumidor recibe una proyección autorizada, nunca los valores de los campos.

Desde `SemaTrail`, con los paquetes locales generados, prueba el SDK de Node.js contra el productor simulado.

```sh
mkdir -p artifacts/demo-node
cd artifacts/demo-node
npm init -y
npm install --ignore-scripts --no-audit --no-fund \
  ../sui-18/sematrail-core-0.7.0-preview.1.tgz
cd ../..
cp bindings/typescript/consumer.ts artifacts/demo-node/consumer.mts
node conformance/cross.mjs node artifacts/demo-node/consumer.mts
```

El archivo usa `runGuide` de `@sematrail/core`. Para conectarlo a tu propio host configura un destino WSS de confianza. El texto y el idioma deben coincidir con una tarea disponible.

```ts
import { runGuide } from "@sematrail/core";

const result = await runGuide({
  endpoint: "wss://app.example/agent",
  locale: "es-ES",
  query: "Crear contacto"
});
console.log(result.outcome, result.stopped);
```

Sustituye el destino de ejemplo y configura la autenticación del consumidor en tu servidor. Comprueba la negociación de versión, la concesión, el catálogo y el consentimiento antes de aceptar propuestas. Después de desconectar, exige una nueva negociación y consentimiento. Consulta el [transporte WebSocket](/es/websocket) y la [integración de terceros](/es/integration).

## Verifica y despliega

| Prueba | Resultado esperado |
| --- | --- |
| Pregunta desde Contactos | Se señala el botón correcto. Al pulsarlo aparece el editor y la guía continúa sin guardar datos. |
| Usuario sin permiso o segunda pestaña | La operación restringida queda fuera del recorrido. La segunda pestaña no recibe indicaciones. |
| Edición o control incorrectos | Se rechaza la edición incompatible. Revisa compilación, idioma, revisión y huella de `controls.json`. |
| Estado obsoleto o respuesta perdida | Se obtiene evidencia nueva. Si una orden pudo ejecutarse, consulta su resultado antes de repetirla. |
| Pausa, detención y desconexión | Se retiran los efectos al terminar. La siguiente pregunta abre una conversación autorizada nueva. |
| Voz desactivada o dictado cancelado | No hay solicitudes de clips ni preguntas enviadas sin confirmación. |
| Servicio de ayuda caído | La aplicación sigue funcionando. Los formularios y acciones de negocio permanecen disponibles. |

Ejecuta `npm test` y `npm run cross` desde SemaTrail. Añade una prueba en navegador con permisos reales de prueba, sin datos de clientes. Registra por separado rechazos de sesión, fallos de mapa y fallos de medios, sin guardar preguntas, audios ni identificadores privados.

Publica juntos los contratos compatibles, el cliente, el host y los controles. Configura el proxy para WSS y afinidad por sesión si el estado vive en memoria. Prueba primero con una organización piloto. Si falla, desactiva la carga del widget o restaura el conjunto compatible anterior. Revoca las sesiones afectadas antes de reabrirlas.

Consulta [paquetes locales](/es/packages), [seguridad](/es/security), [conformidad](/es/conformance) y [despliegue](/es/deployment) para ampliar las comprobaciones.
