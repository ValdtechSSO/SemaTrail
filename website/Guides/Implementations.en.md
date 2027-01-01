## Run Contacts

| Application | SDK | Status |
| --- | --- | --- |
| [Business demo](/live/?lang=en) | 0.1.0-preview.4 | Live |

The demo opens Contacts with the official widget. Select the orange help icon and ask “How do I create an employee?” The guide points to the menu and the fields in the side panel. You can also add customers and items, sort columns, search and edit. Use sample data. Reloading restores the original records.

Choose **Use custom panel** to switch views without losing the records in this tab. Choose **Use official widget** to switch back. On the site, narration starts off. The speaker uses an available local voice. The official widget uses the SDK voice and dictation controls. [An adapter](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Client/BrowserVoice.cs) connects them to the device voices. To dictate, select the microphone and confirm the TinyASR download. Review the draft before sending it. The guide receives the submitted question and audio stays on the device.

The app uses the DnetNetWasmUI Modern theme in SemaTrail colors. The grid and side panel (`Client/DirectoryGrid.cs`) use `BlgGrid` and `DnetFloatingPanel` within `DesktopLayout`. The standalone download runs in text mode and fetches the theme at build time.

[Download the example](/downloads/SemaTrail.Contacts.zip) · [SHA-256](/downloads/SemaTrail.Contacts.zip.sha256)

SemaTrail 0.7.0 (draft) · [SDK NetWasm 0.1.0-preview.4](https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/releases/download/v0.1.0-preview.4/SemaTrail.NetWasm-0.1.0-preview.4.zip) · NetWasm.Sdk 0.18.1 · NetWasm.UI 0.25.0 · DnetNetWasmUI `9483396`.

Use a fresh directory, Bash, Git, curl, unzip, shasum, .NET SDK 11.0.1xx and ASP.NET Core Runtime 10. Run these commands from the extracted example. The first build downloads public dependencies from GitHub and NuGet.org. Dnet controls are built separately under their own terms.

```bash
curl -fL 'https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/releases/download/v0.1.0-preview.4/SemaTrail.NetWasm-0.1.0-preview.4.zip' -o kit.zip
echo '721f7fee4889cace69ac16944f5695537c12ae41eff04888b6133446e3e1f289  kit.zip' | shasum -a 256 -c -
unzip -q kit.zip -d kit
(cd kit && shasum -a 256 -c SHA256SUMS && bash get-controls.sh)
bash build-reference.sh "$PWD/kit"
ASPNETCORE_URLS=http://127.0.0.1:5469 dotnet artifacts/reference/Reference.dll
```

Open `http://127.0.0.1:5469/live/?lang=en`. Open help and ask “How do I create a contact?”. The button should light up. Click it, enter a fictional name and email, press Tab after each and save. Reload with `role=reader` appended with `&` and check that creation is unavailable. The local example uses text only. Reloading resets contacts.

## From click to code

[Connect](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Client/Program.cs) · [WebSocket and permissions](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Public/LiveDemo.cs) · [Guide selection](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/StudioBridge/StudioBridge.cs) · [New contact](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Client/App.nwui#L58) · [Name](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Client/App.nwui#L172) · [Email](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Client/App.nwui#L173) · [Save](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Client/App.cs#L193) · [Search and filters](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Client/App.nwui#L64) · [Favorites](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/Client/App.nwui#L76)

:::exchange

For your own app, start with the kit’s `integrate.patch`. In the client register the guide after `AddDnet` and mount one outlet in the layout. On the server map the guide after authentication. `resolveSession` represents your function that checks identity, tenant and permissions. Keep the same app, version and locale on both ends. The kit’s example is in Spanish.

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

[Studio portable 0.1.0-preview.1](https://github.com/ValdtechSSO/SemaTrail.Studio/releases/download/v0.1.0-preview.1/SemaTrail.Studio-portable-0.1.0-preview.1.zip) · [Download editable guide](/downloads/contacts.json) · [Select and restore an edition](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/README.md)

Unzip the portable editor, run `bash start.sh --empty` in that directory with ASP.NET Core 11 and sign in as `editor` with the temporary password printed locally. Import `contacts.json`, edit the first instruction in both languages and move email above name. Validate, simulate, then choose text only. To try the change in your own host, follow the selection and rollback steps in the example.

**Deployment checks**. Text guidance verified in Chromium and WebKit. Live.wasm is about 4.2 MiB uncompressed. Voice support depends on the device. Use HTTPS and preserve the WebSocket upgrade to `/live/assistance` over WSS. Replace the demo role with server-side permissions. For shared editing see the Studio deployment section below. Compare transferred bytes for Live.wasm and the optional model in Network. Inspect Test diagnostics for disconnections before retrying.

## Choose the architecture

Start with one small task. A person in Contacts asks “How do I add a contact?” The guide locates the right button, waits for the person to press it and checks that the editor opened. **That is your first verifiable outcome.** Saving a contact requires a separate step and permission from the product.

| Component | Inputs and outputs |
| --- | --- |
| Functional Map | Roslyn analyzes C# code. The extractor links templates and resources to actions and controls, producing a technical map and a UI description. |
| Studio and PostgreSQL | Studio imports the sources for review of steps and recordings, then publishes an edition. The host reads the map and approved clips. You can also ship local files without Studio. |
| App · `surface` | The widget sends the question and visible state. It receives guidance, highlights a control and returns the observed result after the click. |
| Host · `controller` | Checks the session and matches `controls.json` to the map. The lexical interpreter identifies the task. The host validates each step before sending a command over WSS. |
| `ProcedureAgent` | Compares observed state with the guide. It proposes the next step, asks for clarification or reports that the goal has been met. It can run without an AI model. |
| Product API | Returns the current identity and rights to the host. Receives business operations from the app and checks whether the user may perform them. |
| Narration and dictation | The narration service returns the approved clip for the command. Dictation returns an editable draft. Both use HTTPS and require separate authorization. |
| External agent | With consent, the agent receives a restricted catalog and proposes actions to the host via `sematrail.consumer.v1`. |

**For in-app guidance**, connect the UI to the controller. The widget and integrated assistant use one application connection. **For third-party guidance**, add the consumer channel once the integrated flow works.

SemaTrail 0.7.0 is a protocol draft. Its public development packages provide contracts and tooling. Our reference implementation adds the Interactive Assistance SDK, NetWasm.UI, DnetNetWasmUI, Functional Map and optionally Studio for centralized editing. On a different framework, build your surface using the [application channel](/runtime).

## Run the base solution

### Public Node.js demo

With Git and Node.js 24 you can test the exchange without an account, microphone or AI key. Start in an empty directory.

```sh
git clone --branch main --depth 1 https://github.com/ValdtechSSO/SemaTrail.git
cd SemaTrail
npm ci --ignore-scripts --no-audit --no-fund
npm run demo
```

The producer simulates consent and interaction. Look for `"outcome": "OBSERVED"` and `"stopped": true`. The sample uses “Añadir cliente” (add a customer). The [interactive Contacts demo](/flow) shows the UI side.

### Development kits

To generate local packages you also need Python 3.11 or later, an SDK supporting .NET 10 and the .NET 10 runtime. Run this from the `SemaTrail` root in Bash or Zsh.

```sh
dotnet restore bindings/dotnet/SemaTrail.Contracts
npm run pack:local
(cd artifacts/sui-18 && shasum -a 256 -c SHA256SUMS)
```

- **.NET**. `SemaTrail.Contracts` provides types and the `SemaTrailJson` codec. Use `SemaTrail.Contracts.Runtime` for the UI and controller. The following commands create a test project.
- **TypeScript and Node.js**. `@sematrail/core` provides `encode`, `decode`, the `runGuide` client and a transcript validator. The external agent section installs the local archive.

```sh
dotnet new console -f net10.0 -o artifacts/demo-dotnet --no-restore
dotnet add artifacts/demo-dotnet package SemaTrail.Contracts \
  --version 0.7.0-preview.1 --source "$PWD/artifacts/sui-18"
```

Replace `artifacts/demo-dotnet/Program.cs` with this sample and run `dotnet run --project artifacts/demo-dotnet --no-restore`. You should see the first message from a tab. Derive the sender from the authenticated connection.

```csharp
using SemaTrail.Contracts;
using SemaTrail.Contracts.Runtime;

var start = new SessionStart {
    SessionId = "demo", AppId = "contacts", AppVersion = "1",
    Locale = "en-US", RequestedMode = AssistanceMode.Guided,
    Sequences = true, StateAfterWait = true
};
var json = SemaTrailJson.Write(start, Sender.Surface);
_ = SemaTrailJson.Read(json, Sender.Surface);
Console.WriteLine(json);
```

### NetWasm reference solution

The [Interactive Assistance SDK](https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK) is public. This guide uses [source preview v0.1.0-preview.4](https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/releases/tag/v0.1.0-preview.4), which includes the source ZIP, manifest and SHA-256 checksums. The kit includes packages. To build from source, follow these steps.

Open a terminal in an empty directory with Git, Bash, the .NET 11.0.1xx SDK and the .NET 10 runtime. The first block fetches the compatible SemaTrail revision and tests the core and protocol.

```sh
git clone --branch v0.1.0-preview.4 --depth 1 https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK.git
cd DnetInteractiveAssistance.SDK
deps="$(mktemp -d)"
tools/bootstrap.sh core "$deps"
```

For the UI, review the [NetWasm and Dnet requirements and licenses](https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/blob/v0.1.0-preview.4/README.md#run-the-ui). In the same terminal, fetch the compatible Dnet revision, build the packages and start the sample.

```sh
tools/bootstrap.sh full "$deps"
cat artifacts/sdk-version
tools/run-sample.sh
```

Open the local sample at `http://127.0.0.1:5199/login/editor`, select **Ayuda** and ask “¿Cómo creo un cliente?”. Stop the server with Ctrl+C. Add `artifacts/local-nuget` to your solution’s `NuGet.config` and pin all assistance packages to the version in `artifacts/sdk-version`. With Playwright Chromium installed, run `tests/run-guide.sh` to check `samples/guided` in both languages.

## Connect your UI

Choose one mounting strategy. Keep one panel per tab.

### Standalone widget

The client loads the panel on demand and a help server distributes the guide. Mark the templates in an `ItemGroup` in your NetWasm.UI project so the locator can identify the current view.

```xml
<AdditionalFiles Update="**\*.nwui"
  NwUiElementAttributes="data-ia-view=&quot;%(Filename)&quot;" />
```

For local testing, start the host in the next section. After starting your application with `<html lang="es-ES">` for the Spanish example, load the module from a fixed development origin.

```js
import("http://127.0.0.1:5310/help.mjs")
  .catch(() => console.warn("Help unavailable"));
```

The module reads `help.json` and the styles. Opening help loads the WebAssembly engine. The file `controls.json` connects controls to the map. Customize the color and placement in `theme.css`. In production, load the module over HTTPS from your own authenticated session path.

### Embedded components

If you register Dnet controls, add `Dnet.NetWasm.Assistance` and `InteractiveAssistance.Browser.NetWasm` to the client. See `samples/minimal/Program.cs` for the complete setup. Adapt this fragment to your services and authenticated WSS address.

```csharp
using Dnet.NetWasm.Assistance;
using InteractiveAssistance.Browser.NetWasm;

services.AddDnetAssistance(options => {
    options.AppId = "contacts";
    options.AppVersion = "1";
    options.Locale = "en-US";
    options.Connect = async ct =>
        await BrowserWebSocketChannel.ConnectAsync(
            new Uri("wss://app.example/assistance"), ct);
});
```

Mount `DnetAssistanceOutlet` alongside `DnetOverlay` and link `_content/Dnet.NetWasm.Assistance/assets/assistance.css`. Declare the scope using `DnetAssistance.ProvideScope("contacts")`. On the button set `Assistance = new() { Id = "new", Label = () => "New contact" }`. Switch to scope `editor` when the editor mounts. Keep identifiers stable across translations and exclude field values and customer identifiers.

## Build the map

:::pipeline

Reproduce the process with the workflow sample from `DnetInteractiveAssistance.SDK`. Run these blocks in the same terminal. `analyze` generates the build map, `surface` extracts actions and `guide` validates the steps and generates locators.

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

In the reference run the analyzer found 14 actions. The guide covered 12 and documented why it omitted two. Review any unresolved items before publishing your own guide.

Open `samples/guided/guia.json`. This fragment of `steps` describes why the button might be missing. To adapt this to Contacts, copy action keys **from your own surface**. The extracted action key can differ from a manually registered control ID.

```json
{
  "action": "Board/OpenEditor",
  "canIntroduce": true,
  "explain": "Pulsa «Nuevo proceso».",
  "when": "Aparece en la pestaña «Plantillas»."
}
```

Replace the project, `--repo`, `--app`, `--version`, resources and revision with your own. Add `--server path/Api.csproj` to `surface` to trace server operations. Define `appId`, `locale`, `views` and `tasks` in the guide. Give each task an ID, title, aliases, goal, steps and outcome. Use `disabled` to explain unavailable controls. Mark a step `optional` only if it is possible to continue without it.

### Try the local widget

Build and start the development host from the SDK root. The app’s port must match `--Origin`. This host uses a local test identity.

```sh
tools/build-widget.sh
dotnet build tools/local-host -c Release
dotnet tools/local-host/bin/Release/net10.0/LocalHost.dll \
  --Map "$out/product/map.json" --Product "$out/product" \
  --Widget artifacts/widget --Origin http://localhost:4899 \
  --urls http://127.0.0.1:5310
```

In another terminal serve the sample application from the SDK root.

```sh
dotnet publish samples/guided -c Release
python3 -m http.server 4899 --bind 127.0.0.1 \
  --directory samples/guided/bin/Release/net10.0-netwasm/publish
```

Open `http://localhost:4899`, choose “Ayuda” and ask “¿Cómo creo un proceso?”. Open “Procesos” in the menu. Look for “Plantillas” to be highlighted before “Nuevo proceso”. When changing ports, adjust the allowed origin and the module URL together.

## Implement the host

Use `InteractiveAssistance.Host` and `InteractiveAssistance.Agent`. Add `InteractiveAssistance.FunctionalMap.Postgres` to read a central map. Keep business APIs in the product. The example routes below belong to the reference adapter and can change in your deployment.

1. **Create a session.** After signing in to the product, send `POST /session` over HTTPS. Resolve the user, tenant, rights and expiry on the server. Select an edition compatible with the application, build, locale and control hash for this tab.
2. **Bind the tab.** Return an opaque identifier and a secure session cookie. The client loads `/s/{id}/help.mjs` from the trusted service. Check the origin and cookie before accepting `/s/{id}/assistance` over WSS. Keep credentials out of URLs and logs.
3. **Open a conversation.** Construct `AuthorizedSession` from current permissions, create one surface per connection and link cancellation to disconnect and revocation.

### A working ASP.NET Core adapter

Add this file to a .NET 10 web project with `InteractiveAssistance.Host`, `InteractiveAssistance.Agent` and `InteractiveAssistance.FunctionalMap.Contracts` from the same local build. It reads a reviewed text guide from disk. Keep `map.json` and `controls.json` together outside the public directory.

:::sample

Create the host once per tenant and edition. The expected digest must come from the trusted deployment manifest. For the sample use app `guided`, build `1`, locale `es-ES` and the SHA-256 of `artifacts/guide-lab/product/controls.json`. The following fragment illustrates the equivalent wiring for Contacts.

```csharp
using InteractiveAssistance.Host;

var guide = new GuideHost(
    new GuideDeployment(tenantId, "contacts", "1", "en-US", controlsSha256),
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

`access.ForTabAsync` represents your product code. Configure ASP.NET Core authentication and authorization. Validate the session cookie, tab binding and current membership against your API. Return a set of permission names and a cancellation token tied to expiry, sign-out and revoked rights. The example uses an HTTP/1.1 WebSocket upgrade. Forward that upgrade through the proxy.

The file implements the application channel. For the standalone widget also serve its assets, `help.json`, `theme.css` and the matching `controls.json` under the tab path. See `tools/local-host/Program.cs` for the static routes. Replace its local test identity with your own authenticated handler.

> Test “Stop → ask again”. Ending a conversation must revoke its media grants and release the old surface. Recheck access and open a fresh surface for the next question. End the whole tab on sign-out or tenant change.

## Inspect the session

Toggle the initial snapshot and select an arrow to read its message. The example uses fictional data from the [Contacts demo](/flow).

:::trace

- `sessionStart` offers capabilities. `sessionReady` sets the mode and available commands. Provide manual help when the catalog is unavailable.
- With `stateOnQuestion`, include current state with the question. Request `getUiState` if the snapshot is missing or incomplete. When authorized, `executeSequence` can group movement, highlighting, explanation and a wait. Keep individual commands as a fallback.
- `commandAcknowledged` confirms receipt. Match `commandResult` by `commandId` and `sequence`. With `stateAfterWait`, verify that the observed revision contains scope `editor`. Refresh state if evidence is insufficient.

## Publish from Studio

Distribute versioned files with the host or use [SemaTrail Studio](https://github.com/ValdtechSSO/SemaTrail.Studio) to review and publish a shared edition. In the latter case keep business data in the product and grant the host read access to the published catalog.

### Shared editing for Contacts

1. Use `dotnet Studio.Server.dll` from the portable directory with `Samples=false`, a dedicated PostgreSQL database in `ConnectionStrings__Studio` and test users. The local `start.sh` launcher isolates its settings and ignores this connection.
2. Before starting Studio, generate the three application settings with `dotnet artifacts/reference/Reference.dll contract`. Set the same `TRAIL_TENANT` for operations and the host. Import the project, stage it and select it on a test host.
3. Check both languages. As a limited `adapter` user run `bridge verify "$ID"`, then activate in Studio. Run the shared host with `TRAIL_SHARED=1`, the same private state and the adapter account. Keep the previous edition for rollback. See the [complete walkthrough in Spanish](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/STUDIO.md).

### Register the product

For the single-language shared map use a database with Functional Map migrations installed. From `src/Studio.Server` in development, inspect the technical map, client surface, API-enriched surface and guide. Replace these paths with your files. The second command writes a draft to the configured database.

```sh
export DOTNET_ENVIRONMENT=Development
studio=bin/Release/net11.0/Studio.Server.dll
dotnet "$studio" --inspect-draft map.json client.json client-api.json guia.json
dotnet "$studio" --register-draft map.json client.json client-api.json guia.json
```

In Studio open the draft from the central catalog. Resolve validation issues. Under Delivery select the shared map, verify the candidate and activate it. Open a new tab to check the release. The shared adapter activates one locale per application and build. Use export or the HTTP adapter for bilingual releases.

### Optional narration and dictation

Build the widget with `IA_NARRATION=true` or `IA_DICTATION=true` before `tools/build-widget.sh`. Set both flags to include both features. Publish each combination in its own directory.

- **Narration.** Add `InteractiveAssistance.Narration.AspNetCore` and a clip reader. Approve each use by text, language, voice and step. In Studio select approved recordings and keep other steps as text. Review the take when a phrase changes. Voice starts off and clips download only after opt-in.
- **Dictation.** Add `InteractiveAssistance.Transcription.AspNetCore` and connect the transcription service authorized by the product. Ask for microphone permission on “Dictate”, submit audio on finish and let the user edit or cancel the draft before sending the question.

Before importing `help.mjs` install only the features you offer. The following example assumes the product does not otherwise record audio. The private `session` adapter must obtain a fresh proof from `NarrationEndpoint.IssueProof` or `DictationEndpoint.IssueProof` for the active surface. Bind each dictation proof to its attempt and locale.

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

If the product also records, set `applicationRecords: true` and share the microphone coordinator. Media channels require their own grants. Keep the instruction visible when a clip is missing. Audio and provider credentials stay outside SemaTrail messages.

## Connect an external agent

For third-party access configure `SemaTrailOptions` on the host, limit the features and provide a consent UI for one tab. Check the agent and user identities and offer only `sematrail.consumer.v1` on that channel. The consumer sees an authorized projection without field values.

From `SemaTrail`, with local packages built, test the Node.js SDK against the simulated producer.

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

The file uses `runGuide` from `@sematrail/core`. When connecting to your own host, configure a trusted WSS endpoint. Choose a query and locale that match an available task.

```ts
import { runGuide } from "@sematrail/core";

const result = await runGuide({
  endpoint: "wss://app.example/agent",
  locale: "en-US",
  query: "Create contact"
});
console.log(result.outcome, result.stopped);
```

Replace the example endpoint and configure consumer authentication on the server. Check version negotiation, grant, catalog and consent before accepting proposals. Require a new negotiation and consent after a disconnect. See [WebSocket binding](/websocket) and [third-party integration](/integration).

## Verify and deploy

| Test | Expected outcome |
| --- | --- |
| Ask from Contacts | The correct button is highlighted. Selecting it opens the editor and guidance continues without saving data. |
| Missing permission or second tab | The restricted action stays outside the procedure. The second tab receives no effects. |
| Mismatched release or control | The incompatible release is rejected. Check build, locale, revision and `controls.json` digest. |
| Stale state or lost response | Refresh the evidence. If a command may have run, query its outcome before repeating it. |
| Pause, stop and disconnect | Effects clear when the session ends. The next question opens a newly authorized conversation. |
| Voice disabled or dictation canceled | No clip requests while muted and no questions submitted without confirmation. |
| Help server unavailable | The product continues to work. Forms and business operations remain available. |

Run `npm test` and `npm run cross` from SemaTrail. Add a browser test with representative permissions and synthetic data. Record session denials, map failures and media errors separately without logging questions, audio or private identifiers.

Ship matching contracts, UI, host and controls together. Configure WSS and session affinity at the proxy if you keep state in memory. Start with one pilot tenant. On failure disable widget loading or restore the previous compatible set. Revoke affected sessions before reopening them.

See [local packages](/packages), [security](/security), [conformance](/conformance) and [deployment](/deployment) for more checks.
