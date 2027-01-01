# SemaTrail · 0.7.0 draft

[Try it live](https://sematrail.com/live/?lang=en) · [Integrate in my app](https://sematrail.com/implementations) · [Edit with Studio](https://sematrail.com/implementations#studio) · [Contribute](https://sematrail.com/community)

[Contacts source](https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/README.md) · [NetWasm kit 0.1.0-preview.4](https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/releases/download/v0.1.0-preview.4/SemaTrail.NetWasm-0.1.0-preview.4.zip) · [Studio 0.1.0-preview.1](https://github.com/ValdtechSSO/SemaTrail.Studio/releases/download/v0.1.0-preview.1/SemaTrail.Studio-portable-0.1.0-preview.1.zip)

[Protocol walkthrough](https://sematrail.com/flow) · [Website source](https://github.com/ValdtechSSO/SemaTrail/tree/main/website)

The `main` branch contains the 0.7.0 draft. The [documentation](https://sematrail.com/docs) and demo cover the same draft. Preview packages are built locally.

Guided controllers may accept a complete initial observation via `stateOnQuestion`. Guidance may appear while the cursor travels. See [immediate presentation](SPECIFICATION.md#immediate-presentation-and-first-question).

Guided surfaces can negotiate `stateAfterWait` to include a fresh observation in a wait result. Explicit reads remain available. [0.7.0](SPECIFICATION.md#observation-on-wait-completion)

A guided surface can advertise `sequences` to execute one step in a single command. See [guided sequences and verification](SPECIFICATION.md#guided-sequences).

[Español](README.md) · [Specification](SPECIFICATION.md) · [Integration and migration](INTEGRATION.md) · [Tested scope](CONFORMANCE.md) · [Local packages and SDK](LOCAL_PACKAGES.en.md)

SemaTrail is an open protocol for guiding a person through an application. In the demo an assistant helps someone find the control for adding a customer. The user opens the editor and the application verifies the result. No API keys or external services are needed.

This draft may change incompatibly. See [licensing](LICENSING.md), the [threat model](THREAT_MODEL.md) and [deployment checklist](DEPLOYMENT.md) before integrating.

A person grants access to one live interface. An authorized consumer can ask what is available, discover an approved procedure, highlight a control and wait for the person. The host checks identity, policy, control of the surface and the current revision. Only the application can establish the business outcome.

| Profile | Purpose | Dependencies |
|---|---|---|
| Core | Discover versions, negotiate and manage a grant | Required |
| Observe | Read minimized state and receive changes | Core |
| Catalog | Find approved features and their steps | Core |
| Guided | Propose presentation and wait for a person | All three above |

## Run the two-process example

Use Node.js 24 from the repository root. Add `--offline` to the install command if the cache is ready.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run demo
npm test
```

The [producer](examples/minimal-producer/server.mjs) listens on a temporary loopback port. The [TypeScript consumer](examples/minimal-consumer-ts/client.ts) uses the [WebSocket binding](transport-bindings/websocket-reference.md). Consent, state and interaction are synthetic. Expect `OBSERVED` and `stopped: true`. The client verifies that the editor opened, then stops. Try `npm run demo -- timeout` to see why successful highlighting alone is insufficient. That case intentionally exits with code 1.

Read the [guided transcript](examples/guided.jsonl) in order. Only the value inside `message` goes on the wire. See also the [application exchange](conformance/surface.jsonl). Load all seven [schemas](schemas/0.7.0) locally. An implementer can use another language and validator. The optional [.NET contracts](bindings/dotnet/README.md) and [cross-process runner](conformance/README.md) exercise a second client.

See the [local build procedure](release/README.md), [change history](CHANGELOG.md), [governance](GOVERNANCE.md), [contribution process](CONTRIBUTING.md) and [security reporting instructions](SECURITY.md).
