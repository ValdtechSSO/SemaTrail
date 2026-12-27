# Conformance checks

After the [quickstart](/docs), verify the JavaScript host with TypeScript and C# consumers. Install a .NET SDK that supports net10.0, the .NET 10 runtime and the Native AOT prerequisites for the final command.

```sh
npm test
node website/tools/check-flow.mjs .
npm run cross
node conformance/cross.mjs node examples/minimal-consumer-ts/client.ts
bindings/dotnet/verify.sh
```

The demo check validates four runs across English and Spanish, with and without initial state. The final command verifies managed, trimmed and Native AOT builds and creates a local NuGet file.

## Tested scope

The 0.7.0 suite covers 111 Node tests and seven cross-process C# scenarios. The .NET checks cover 29 message types, 120 successful round trips and 62 rejection cases. A separate [application channel](/runtime) fixture checks all 15 UI message types. These synthetic tests do not certify a production deployment.

## Compatibility matrix

| Host and consumer | Profiles | Checks |
|---|---|---|
| JavaScript and C# | Core alone, with Observe, with Catalog and with both | Four read-only selections, pause, limits and rejected guidance proposals. |
| JavaScript and C# | Guided and its dependencies | UTF-8 fragmentation, changed identifiers and recovery of a lost result. |
| JavaScript and TypeScript | Guided and its dependencies | Guidance, waiting, cancellation, revocation, stale state, event loss, pagination and termination. |
| Isolated .NET and TypeScript | Guided and its dependencies | Separate two-tab Chromium trial. Only the authorized tab received guidance. |

The reference producer simulates consent. These checks do not verify production authentication or business operations. See the [message examples](/examples) and the [production checklist](/deployment).
