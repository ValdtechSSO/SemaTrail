# Evidence for the 0.7.0 draft

Scope of the 0.7.0 local candidate. The reference binding uses WebSocket text messages and the bootstrap token `sematrail.consumer.v1`. Every selection below includes Core. A test result applies to the selected roles and cases only.

| Host and consumer | Negotiated profiles | Observed behavior |
|---|---|---|
| Synthetic JavaScript host and C# probe | Core alone, Observe, Catalog, Observe plus Catalog | Four readOnly selections. Pause, resume, limits on reads, withheld operations and rejected presentation proposals. |
| Synthetic JavaScript host and C# probe | Observe, Catalog, Guided | Three selections with all dependencies. Fragmented UTF-8, changed identifiers and recovery of a lost presentation result by command ID. |
| Synthetic JavaScript host and TypeScript consumer | Observe, Catalog, Guided | One-step guidance, visual feedback, observation, timeout, cancellation, revocation, stale state, event loss, pagination, Stop and deliberate peer faults. |
| Isolated .NET host and TypeScript consumer | Observe, Catalog, Guided | Local WSS, user approval, three guidance steps and observation in Chromium with both tab orders. The other tab received no guidance. The host rejects partial selections. Product-side tests are separate from the portable suite. |

The [portable checks](conformance/README.md) include 108 Node tests and seven cross-process C# scenarios. The independent JS validator reads seven local schemas. The .NET checks cover 29 message types, 120 successful round trips and 62 negative fixtures in managed, trimmed and native runs. The twelve legacy frames are part of the 62 rejections. An additional [UI fixture](conformance/surface.jsonl) covers all 15 application message types, sender checks and the rejection of 1.0 and 0.3.0.

The reference environment used Node 24.18.0, .NET SDK 11.0.101, runtime 10, macOS ARM64. The browser trial used synthetic data, human input simulated by automation and a lexical interpreter. The portable producer simulates human consent. Its fixtures do not validate production authentication, deployment policy, business writes, audio or other transports. No independent third-party adoption, certification, universal interoperability or stable 1.0 status is claimed.

The [surface suite](conformance/surface.test.mjs) verifies negotiation, condition, session, revision, completeness, closed fields, fallback and separation from consumer responses for stateAfterWait.
