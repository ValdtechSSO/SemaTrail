# SemaTrail website

The **Live demo** menu opens the [Contacts sandbox](https://sematrail.com/live/?lang=en) in the selected language. Local documentation builds redirect this link to the hosted sandbox. The existing [protocol walkthrough](https://sematrail.com/flow) runs independently.

To run Contacts independently, follow [English](contacts/README.md) or [Español](contacts/README.es.md). To serve both the website and Contacts locally, prepare the kit with controls as described there. From this directory use Python 3.9+, Bash and the same .NET tools.

```bash
bash build-contacts.sh /absolute/path/to/kit
(cd out/site && dotnet Server.dll --urls http://127.0.0.1:8080)
```

Open [the panel](http://127.0.0.1:8080/live/?lang=en) or [the SDK widget](http://127.0.0.1:8080/live/?lang=es&widget=1). Both use text by default. To enable local speech on the custom panel, pass a second argument pointing to the four model and engine files listed with checksums in [build-contacts.sh](build-contacts.sh). Review [third-party notices](THIRD_PARTY.md) before distribution. No speech models enter the source ZIP. Run [the CI walkthrough](tools/verify-contacts.sh) in a fresh checkout with Playwright available. The website build only bundles files listed in [the source manifest](tools/contacts.txt).

The build sets `SEMATRAIL_LIVE_PROJECT` to an absolute project path providing `LiveDemo.Map(WebApplication)`, runs the website build and installs the published client under `out/site/wwwroot/live/`. Use the combined package on sematrail.com. The documentation-only build does not contain the live application.

[sematrail.com](https://sematrail.com) · [Español](https://sematrail.com/es/) · [Protocol repository](https://github.com/ValdtechSSO/SemaTrail/tree/main)

This directory contains the public website for the SemaTrail 0.7.0 draft and its interactive demo. The repository root contains the protocol and conformance suite. Build from a complete checkout of main so the site uses the matching protocol sources.

## Run locally

Use Python 3.9+, Bash, the .NET SDK selected by [global.json](global.json), the .NET 10 ASP.NET Core runtime, and Node.js 24 for the smoke test. Restore the packages from NuGet.org. Review the [dependencies and SDK license](THIRD_PARTY.md) before building.

```sh
git clone https://github.com/ValdtechSSO/SemaTrail.git
cd SemaTrail/website
./build.sh
(cd out/site && dotnet Server.dll --urls http://127.0.0.1:8080)
```

Open [the English site](http://127.0.0.1:8080/) or [the Spanish site](http://127.0.0.1:8080/es/). In a second terminal run the following command from the checkout.

```sh
node tools/check.mjs http://127.0.0.1:8080
```

This checks all 36 pages without running client JavaScript, including local anchors, seven current schemas and six archived schemas, static assets and missing routes. To verify hydration in a browser, open the mobile menu and step through the four messages on the home page. The example uses a local transcript and sends no application commands.

## Implementations

The main menu opens `/implementations` or `/es/implementations`. Edit the two guides in `Guides/` together. The server renders the architecture and chapter index. The message inspector reuses the demo exchange validated by `tools/check-flow.mjs`. Its sample data stays in the browser. The downloadable ASP.NET Core adapter and the inline code view both use `Guides/GuideHost.cs`.

## Interactive demo

The home pages link to `/flow` and `/es/flow`. The demo simulates a guided session with fictional contacts using the same 0.7.0 draft as the specification and schemas. The demo and the implementation guide share `www/flow/messages.mjs`.

With a local 0.7.0 protocol checkout and its conformance dependencies installed, run `node tools/check-flow.mjs ..` to validate both message sequences in both languages.

## Container

Run `./build.sh` first. The runtime image copies the resulting portable publication and runs under a non-root account.

```sh
docker build -t sematrail-web .
docker run --rm --read-only --tmpfs /tmp -p 127.0.0.1:8080:8080 sematrail-web
```

Use a TLS reverse proxy that preserves the original Host header. The canonical host is `sematrail.com`. The optional HTTP-01 webroot is a read-only mount at `/acme`. Keep private keys outside this container. The health endpoint is `GET /healthz`.

## Content

- `UI/` contains shared C# components. NetWasm.UI 0.25.0 renders the initial HTML on the server and hydrates the interactive controls in WebAssembly.
- `Guides/` contains introductory material in English and Spanish. The normative reference remains in English.
- `build.sh` copies the selected reference pages and seven versioned schemas from the protocol checkout. `Reference/` preserves older schema URLs. Check the release inventories and both languages after updating the draft.
- `tools/terrain.mjs` generates the contour illustration.

See [licensing](LICENSING.md) and [third-party notices](THIRD_PARTY.md).
