# WebSocket reference binding · SemaTrail 0.6.0

This binding specifies the consumer-facing connection for the [draft](../SPECIFICATION.md) and its relationship to an existing runtime channel. The external role has been exercised in an isolated application with the existing UI channel. It is disabled by default. Other bindings can carry the same semantics.

## 1. Connection and first exchange

The product supplies a trusted endpoint and authenticates the principal. For the reference deployment, the endpoint path is `/assistance` on the existing listener. Use WSS except for isolated loopback fixtures. Do not follow redirects to arbitrary hosts. Validate authentication, audience, tenant and allowed role on upgrade. For a browser, check Origin against the product allowlist including scheme, host and port. Reject a missing or untrusted origin for cookie authentication. A non-browser consumer needs independently verified client authorization. Never forward a person's product cookie to an external consumer. Do not place credentials in URLs or protocol messages.

A SemaTrail consumer MUST offer exactly the WebSocket subprotocol token `sematrail.consumer.v1`. Here v1 identifies the bootstrap convention. Protocol version 0.6.0 is selected inside that convention. A product enabling this role MUST select and echo the token only for an authorized principal. The token expresses a requested channel role and carries no authority. The application still requires user consent on the trusted UI before disclosing the bound session. Never select a role by inspecting the first JSON body.

| Offer and credential scope | Upgrade decision | First messages |
|---|---|---|
| No subprotocol, authorized existing UI | Bind surface and controller | sessionStart → sessionReady, both 0.6.0 |
| sematrail.consumer.v1, authorized consumer, feature enabled | Echo exactly sematrail.consumer.v1 | describeCapabilities → capabilities, then negotiate → negotiated |
| Missing consumer offer on consumer-only credentials, unsupported or mixed offers | Reject before upgrade | None |
| Missing identity, unauthorized role, disallowed origin or disabled external access | Reject before upgrade | None |
| Old server accepts upgrade but does not echo the requested token | Consumer closes without sending application data | None |

Use HTTP 401 for a missing principal, 403 for a denied upgrade and 400 for malformed or unsupported offers. Never reconnect under a different role or version. No raw consumer message may be forwarded to the runtime. An implementation can disable the consumer path while retaining existing UI service.

Illustrative handshake headers, in addition to the normal WebSocket upgrade:

```http
Sec-WebSocket-Protocol: sematrail.consumer.v1
```

The same header must appear in the successful response. After selection, send this text message:

```json
{"type":"describeCapabilities","body":{"schemaVersion":"0.6.0","requestId":"r1"}}
```

The [guided exchange](../examples/guided.jsonl) continues with the exact descriptor, selection, pending approval, ready state, catalog, observations and commands. The wrapper keys `from` and `message` belong only to the fixture. The wire contains the object inside `message`. The peer direction comes from the authenticated connection.

## 2. Framing and dispatch

One complete UTF-8 JSON object per WebSocket text message. No binary frames, concatenated objects, line-oriented stream or additional RPC envelope. Support fragmentation, including splitting a multibyte character. Count decoded payload bytes after decompression, before allocating an unbounded buffer. Reassemble before JSON parsing. Maximum message 262144 bytes or the advertised maximum, whichever is smaller. Maximum JSON nesting depth 12 including the top object. Reject duplicate keys after unescaping names. Numbers MUST use decimal integer notation within the schema bounds. Validate UTF-8 strictly and disallow unpaired surrogate escapes.

Use one ordered sender per direction. Bound queued bytes and pending work. Stop and local revocation have priority over new proposals. Keep receiving control messages while a command waits. Control frames such as ping and pong never carry SemaTrail data. The binding requires no application heartbeat. Apply host timeouts to incomplete messages and pending grants. A transport keepalive cannot renew consent.

| Direction | Allowed types |
|---|---|
| Consumer → host, unbound | describeCapabilities, negotiate, requestSession |
| Consumer → host, bound | getUiState, findFeatures, getProcedure, proposeCommand, getCommandResult, cancel, pause, resume, stop |
| Host → consumer, establishment | capabilities, negotiated, sessionPending, sessionReady |
| Host → consumer, bound | uiSnapshot, features, procedure, commandAcknowledged, commandResult, cancelAccepted, sessionPaused, sessionResumed, sessionEnd, stateChanged, userIntervention, resyncRequired |
| Host → consumer, any state with a valid requestId | protocolError |

Validate profile, state and direction before processing. A correlatable, well-framed invalid request can receive INVALID_MESSAGE. Never reflect an untrusted ID, payload or exception in an error. For an invalid requestId or unparseable envelope close with 1002. Close with 1003 for binary, 1007 for invalid UTF-8, 1009 for size violations and 1008 for a role or policy violation. For irreconcilable versions send VERSION_MISMATCH if safely correlated and close with 1002. Normal end uses 1000 after sessionEnd. A close frame is not proof of a business result.

## 3. Correlation and recovery

The core lifecycle applies unchanged. An ordered connection provides no total order between directions. Stop may cross an already-sent observation request. Ignore its late answer after revocation. A command timeout is independent of the grant lifetime and never extends it. If a timeout may hide a completed effect, use outcomeUnknown. A lost connection requires a new authenticated session. Never carry page cursors, command identities or event watermarks over to the next grant. Do not infer completion from an absent event. Recover in-session from a new complete snapshot.

## 4. Reference runtime mapping

The reference UI is both widget and runtime on **one existing socket**. An authorized external consumer uses a different connection to the same service. The host holds both bindings, the private identity mapping and the exclusive controller decision. The [legacy extract](legacy-1.0.jsonl) contains selected sanitized frames of a real 1.0 session. Intervening observations and private questions were omitted. These frames must fail on every connection. See the [current application exchange](../conformance/surface.jsonl).

| Operation | Existing runtime behavior | External obligation |
|---|---|---|
| Bind | UI supplies appId, appVersion, locale, requestedMode and its own sessionId. Host sets mode, commands and knowledgeAvailable. | Verify product identity and build. Obtain consent out of band and issue a different opaque external handle. |
| Discover | No subscriber or catalog query on this socket. | Answer from the host's authorized catalog and runtime capabilities. |
| Observe | Host agentCommand getUiState → runtime commandAcknowledged, uiSnapshot, commandResult. Runtime may send stateChanged. | Filter to the bound surface. Project allowed elements, effective operations and opaque references. Maintain a distinct event counter. |
| Highlight or move | agentCommand carries commandId, sequence, expectedRevision, target, action, duration payload and timeoutMs. | Validate the proposal and derive a trusted command. Keep a correlation table between consumer requests, public commands and private runtime commands. |
| Explain | Host resolves text and sends explain. | Consumer supplies the approved step reference only. Confirm presentation from the runtime result. Never forward a private reply. |
| Wait | The runtime receives a typed condition without a top-level target. | Check the proposal target against the step and derive its condition. Confirm the predicate from actual evidence. |
| Pause and end | UI may send pause, resume, userIntervention or sessionEnd. Host can send cancel. | Pause or revoke both control and presentation, even while the consumer is idle. Reject unsupported control semantics. |
| Recovery | Host can request a new snapshot. A UI connection loss has no session replay. | Enforce public expiry, deduplication and recovery independently. |

A bound consumer must never receive a grant if the host cannot enforce these controls. A runtime success with event `gone` cannot prove an activation. An `enabled` wait can return when a target disappears in the reference runtime. Recheck presence and enabled state. For an `anyActivated` predicate require evidence that a specific allowed member was used before translating `activated` to `anyActivated`. A stale revision must be reobserved. If a result has no safe equivalent, reject the requested operation or report uncertainty. Do not approximate it with success.

## 5. Evidence and limits

The [loopback checks](../conformance/socket.test.mjs) exercise subprotocol selection, refusal of missing or mixed offers, omitted echo, version mismatch, role violations, fragmented UTF-8, binary and oversized messages, duplicate keys, approval denial, correlated replies, cancellation, revocation and results crossing Stop. The simulated producer is a test fixture with no product identity or real browser session.

A product deployment still needs tests of identity, authorization, real consent, competing controllers, two contexts with identical targets, revocation across reconnection and continued UI service when the external role is disabled.

The optional [wait observation](../SPECIFICATION.md#observation-on-wait-completion) travels in the same surface commandResult frame. The existing byte limit and message directions apply.
