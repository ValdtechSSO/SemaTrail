# Integration and migration · 0.7.0

This guide is informative. Use the [specification](SPECIFICATION.md) and [WebSocket binding](transport-bindings/websocket-reference.md) to resolve implementation questions.

## Start with a read-only surface

1. Register a small, synthetic interface. Assign stable feature, procedure, step and target identifiers. Keep an opaque instance identifier for each repeated row. Maintain an increasing revision and one event counter per session. Exclude field values and private conversations.
2. Select the least privileged supported profile set. For a catalog-only integration use Core and Catalog in readOnly mode. To show the interface state as well, negotiate Observe. Return an empty list of operations in read-only snapshots.
3. For the reference binding configure the endpoint independently of messages. An illustrative endpoint is `wss://service.example/assistance`. Authenticate the caller and check the audience, tenant and intended role. Select only `sematrail.consumer.v1` for the external consumer. Verify the echo before sending discovery. Never put tokens in the URL or copy browser credentials.
4. Load [message.schema.json](schemas/0.7.0/message.schema.json) and its six peers from disk. Resolve their versioned identifiers locally. Before mapping to objects reject duplicate keys, invalid UTF-8, excess depth and oversize payloads. Validate direction from the authenticated channel. The [validator](transport-bindings/validate.mjs) illustrates this in JavaScript.
5. Follow [catalog.jsonl](examples/catalog.jsonl) for discovery, exact selection, pending approval and grant. Require a trusted human decision for one surface. Bind the opaque session handle to that context. Deny by default. Page only through the same query, grant and version. If a page becomes stale, discard the incomplete set.
6. Recheck authorization on every read, result and dispatch. On a lost connection, start again with new consent. Use the [read-only runner](conformance/README.md) to check the fixture before implementing presentation.

## Add Guided

Offer Guided only with all dependencies. Read the current snapshot and catalog. Resolve the procedure against the granted build and map. Refuse an unavailable target or conflicting evidence. In the [example](examples/guided.jsonl), request a highlight, check the acknowledgment and correlated terminal result, then explain and wait. Link the wait to the approved step. A subsequent complete snapshot must show the expected active scope at or after the observed revision. A click alone cannot prove that a write succeeded.

Keep a bounded command history. A repeated request with the same typed arguments can retrieve the existing outcome. A conflict cannot authorize another dispatch. If delivery is uncertain, query by command ID while authorized. Stop proposing after event loss and recover with a complete snapshot. End the grant on revocation. Test [denial](examples/denied.jsonl), [stale state](examples/stale.jsonl), [timeout](examples/timeout.jsonl) and [interruption](examples/controls.jsonl) before using a live UI.

## Keep an existing UI channel working

| Existing integration | Migration and rollback |
|---|---|
| Runtime uses sessionStart and schemaVersion 1.0 | Rebuild both UI and host for 0.7.0. Preserve the session handshake. The [legacy examples](transport-bindings/legacy-1.0.jsonl) are deliberately invalid in every direction. |
| Host has a private runtime command loop | Add a separately authorized consumer role on the existing listener. Check proposals through the same policy and dispatcher. Keep external handles distinct from runtime identifiers. |
| Application has a private feature map | Publish only authorized projections. Never export source locations, private prompts, SQL or a complete internal graph. |
| New client encounters a missing subprotocol or unsupported version | Stop before any action. Report VERSION_MISMATCH where a correlated protocol error is possible. Offer safe manual help if available. Never reconnect under a more privileged role. |
| Roll back the preview | Stop and revoke grants, clear effects and disable new external upgrades. Check that the existing UI still works and that old session handles cannot be reused. |

Keep a frozen matching set of components for rollback, test both tab orders and verify that the second tab observes no commands. Negotiate the exact version again on every new connection. Follow the [compatibility policy](GOVERNANCE.md) when changing a deployed binding or migrating schema identifiers.

## Upgrade to 0.7.0

Upgrade the application channel and external clients together. The same seven schemas cover all four senders. Use the role established by the authenticated connection and preserve the boundary between the UI and the external consumer.

| Capability | When available | Fallback |
|---|---|---|
| `sequences` | The UI offers sequences and the controller grants `executeSequence` in guided mode. One command groups cursor movement, highlighting, explanation and a wait. | Send the authorized effects individually. |
| `stateOnQuestion` | The controller accepts a complete, current snapshot on the first guided question. | Keep the question and request `getUiState` when needed. |
| `stateAfterWait` | Both endpoints agree. After a successful wait the UI can return fresh state with the observed event. | Read the missing state without repeating the completed action. |

Test the [application channel](runtime/README.md) with each capability enabled and disabled. A consumer always receives a separately authorized view. The optional snapshots remain on the application channel.

## Transition from private drafts

Update widget, host and consumers together when migrating from UI 1.0 or any earlier consumer draft. Close active sessions and refresh cached assets. The WebSocket token is unchanged from 0.2.0. Schema identifiers, the discovery envelope version and the negotiated selection now use 0.7.0. Before deployment review the [threat model](THREAT_MODEL.md) and [deployment checks](DEPLOYMENT.md).

Keep the original snapshot and the matching producer and client together during the transition. Start a separate 0.7.0 deployment. For .NET, build the [local package](bindings/dotnet/README.md) and install `SemaTrail.Contracts` version `0.7.0-preview.1`, import `SemaTrail.Contracts` and use `SemaTrailJson`. Load [the 0.7.0 schemas](schemas/0.7.0) locally.

Offer only `sematrail.consumer.v1` and verify the exact echo. Send the first frame as follows.

```json
{"type":"describeCapabilities","body":{"schemaVersion":"0.7.0","requestId":"r1"}}
```

Select `version` equal to `0.7.0` during negotiation and request fresh consent. The [socket tests](conformance/socket.test.mjs) cover rejection of the old selection. Never retry under another role. To roll back, revoke grants, disconnect both peers and restore both from the same original snapshot.
