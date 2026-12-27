# Local packages for SemaTrail 0.7.0

[Español](LOCAL_PACKAGES.md) · [SDK API](bindings/typescript/README.md) · [.NET contracts](bindings/dotnet/README.md)

All four directions use SemaTrail 0.7.0. Use Node.js 24, npm, Python 3.11+, an SDK supporting .NET 10 and runtime 10. Start in the repository root. Populate dependency caches once with `npm ci --ignore-scripts --no-audit --no-fund` and `dotnet restore bindings/dotnet/SemaTrail.Contracts` if needed. These steps may download dependencies.

```sh
npm run pack:local
(cd artifacts/sui-18 && shasum -a 256 -c SHA256SUMS)
```

The offline build verifies the source inventory, installs the resulting files in temporary consumers, checks the wire examples and exercises the installed SDK against a loopback producer. An existing output directory must match byte for byte. Preserve it separately before building changed content. The npm package is private. This workflow does not publish to registries.

## JavaScript and TypeScript

```sh
repo="$PWD"
mkdir -p artifacts/demo-node
cd artifacts/demo-node
npm init -y
npm install --offline --ignore-scripts --no-audit --no-fund "$repo/artifacts/sui-18/sematrail-core-0.7.0-preview.1.tgz"
./node_modules/.bin/sematrail validate --transcript "$repo/examples/guided.jsonl"
printf '%s' '{"type":"describeCapabilities","body":{"schemaVersion":"0.7.0","requestId":"r1"}}' | ./node_modules/.bin/sematrail validate --from consumer -
cd "$repo"
cp bindings/typescript/consumer.ts artifacts/demo-node/consumer.mts
node conformance/cross.mjs node artifacts/demo-node/consumer.mts
```

Omit `--offline` if npm needs to fetch missing dependencies. Expect 27 messages for the transcript. The reference consumer must observe the simulated UI transition and stop before any business write. Set the endpoint, locale and query in the [consumer example](bindings/typescript/consumer.ts).

## .NET

```sh
dotnet new console -f net10.0 -o artifacts/demo-dotnet --no-restore
dotnet add artifacts/demo-dotnet package SemaTrail.Contracts --version 0.7.0-preview.1 --source "$PWD/artifacts/sui-18"
```

Replace `artifacts/demo-dotnet/Program.cs` with the following code and run `dotnet run --project artifacts/demo-dotnet --no-restore`.

```csharp
using SemaTrail.Contracts;

var frame = SemaTrailJson.Write(new DescribeCapabilitiesBody("r1"), Sender.Consumer);
_ = SemaTrailJson.Read(frame, Sender.Consumer);
Console.WriteLine(frame);
```

The .NET package handles validated serialization. The reusable WebSocket consumer in this preview is written in TypeScript.

## Limits

Individual frames are limited to 262144 bytes. Supply the actual sender from the authenticated channel. The transcript command accepts one complete reference session up to 8 MiB and 10000 records, one JSON object with `from` and `message` per line. It checks negotiation, consent ordering, correlation, proposal revisions, available actions and termination. See [conformance](CONFORMANCE.md) for what is tested. A passing trace does not verify identities, actual consent, real UI effects or timing. Use synthetic or sanitized records.
