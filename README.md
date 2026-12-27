# SemaTrail website

[sematrail.com](https://sematrail.com) · [Español](https://sematrail.com/es/) · [Protocol repository](https://github.com/ValdtechSSO/SemaTrail/tree/main)

This branch contains the public website for the SemaTrail 0.3.0 draft. The protocol source and conformance suite live on `main`. The website has a separate history so a site release can leave protocol tags and checksums intact.

## Run locally

Use Bash, the .NET SDK selected by [global.json](global.json), the .NET 10 ASP.NET Core runtime, and Node.js 24 for the smoke test. Restore the packages from NuGet.org. Review the [dependencies and SDK license](THIRD_PARTY.md) before building.

```sh
git clone --branch website --single-branch https://github.com/ValdtechSSO/SemaTrail.git sematrail-web
cd sematrail-web
./build.sh
(cd out/site && dotnet Server.dll --urls http://127.0.0.1:8080)
```

Open [the English site](http://127.0.0.1:8080/) or [the Spanish site](http://127.0.0.1:8080/es/). In a second terminal run the following command from the checkout.

```sh
node tools/check.mjs http://127.0.0.1:8080
```

This checks all 30 pages without running client JavaScript, including local anchors, six schemas, static assets and missing routes. To verify hydration in a browser, open the mobile menu and step through the four messages on the home page. The example uses a local transcript and sends no application commands.

## Interactive preview

The home pages link to `/flow` and `/es/flow`. The demo simulates a guided session with fictional contacts using the 0.7.0 preview. The published specification and schema pages still cover 0.3.0. Only the demo loads the files in `www/flow/`.

With a local 0.7.0 protocol checkout and its conformance dependencies installed, run `node tools/check-flow.mjs /path/to/sematrail-0.7.0` to validate both message sequences in both languages.

## Container

Run `./build.sh` first. The runtime image copies the resulting portable publication and runs under a non-root account.

```sh
docker build -t sematrail-web .
docker run --rm --read-only --tmpfs /tmp -p 127.0.0.1:8080:8080 sematrail-web
```

Use a TLS reverse proxy that preserves the original Host header. The canonical host is `sematrail.com`. The optional HTTP-01 webroot is a read-only mount at `/acme`. Keep private keys outside this container. The health endpoint is `GET /healthz`.

## Content

- `UI/` contains shared C# components. NetWasm.UI 0.23.0 renders the initial HTML on the server and hydrates the interactive controls in WebAssembly.
- `Guides/` contains introductory material in English and Spanish. The normative reference remains in English.
- `Reference/` is a selected snapshot from [tag 0.3.0](https://github.com/ValdtechSSO/SemaTrail/tree/0.3.0). For a new draft, verify each file against the release inventory, update versioned links and message samples, then run the checks in both languages.
- `tools/terrain.mjs` generates the contour illustration.

See [licensing](LICENSING.md) and [third-party notices](THIRD_PARTY.md).
