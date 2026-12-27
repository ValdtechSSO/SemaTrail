# SemaTrail Runtime 1.0 · local candidate

Runtime defines the trusted application surface of SemaTrail. It preserves the deployed UI framing, including the historical schema identifier. This candidate does not change the published 0.3.0 consumer binding. Implementations MAY support only the consumer profiles they need. The host MUST enforce authorization for every proposal even when both endpoints use the same library.

## Binding and roles

One authenticated connection belongs to one UI session. Bind the origin, application, build, principal and isolation policy at the host. A browser supplies no trusted identity in a frame. Send one UTF-8 JSON text message per envelope. Use the [structural schema](schema-1.0.json) and the [semantic validation rules](../bindings/dotnet/SemaTrail.Contracts/Runtime/MessageValidator.cs) together. The endpoint determines the role before decoding. Never retry a rejected consumer frame as Runtime. A consumer cannot claim the privileges of a UI, issue host commands or report their results.

| From | Messages | Meaning |
| --- | --- | --- |
| UI | sessionStart | Request mode, application, build and locale. |
| Host | sessionReady | Establish the effective mode, knowledge and command set. |
| UI | userMessage, pause, resume, userIntervention | Private conversation and human control. Resume from fresh state. |
| UI | uiSnapshot, stateChanged | Observations, activations and invalidation. An incomplete snapshot is not proof of absence. |
| Host | agentCommand, cancel, resyncRequired | Authorize one command, request cancellation or require a fresh snapshot. |
| UI | commandAcknowledged, commandResult | Confirm receipt, then report terminal status and observed revision. |
| Either | protocolError, sessionEnd | Signal failure or terminate. Reject disallowed messages in the current state. |

Session IDs MUST match. Commands carry a unique commandId, increasing sequence, expected revision and bounded timeout. Correlate receipt and result by commandId and sequence. Acknowledgement does not prove execution. Reject stale actions and duplicate effects. Refresh observations on invalidation. On interruption stop pending assistance without undoing human actions. The host and UI MUST enforce the effective permissions independently.

## Operations

- getUiState and getAvailableActions provide evidence. A snapshot carries semantic identifiers, control state and operations. Exclude typed values and credentials. Only the authorized UI supplies activation evidence.
- highlight and moveCursor require a target and a duration. explain renders plain text. waitForUser requires exactly one of activated, visible, enabled, scopeActive, routeActive or anyActivated. Match scope, id and optional opaque instance. Observe actual user activity, including a removed first alternative for anyActivated. Visual success alone never proves activation. stop clears assistance.
- navigate, activate, fillField and invokeAction require an isolated demonstration, an explicit allowlist and permitted impact. Only registered logical routes, targets, synthetic sample keys and action IDs are eligible. Sensitive actions remain forbidden. Guided leaves product actions to the person.
- Reject unknown fields, duplicates, versions other than 1.0, invalid identifiers and over-limit data. Limits include 262144 UTF-8 bytes, depth 12, 128 characters per ID, 2000 per text, 500 elements, 200 auxiliary entries, 300000 ms per command and 30000 ms per visual effect.

## Implementation

Use SemaTrail.Contracts.Runtime.ProtocolSerializer for UI messages and SemaTrail.Contracts.SemaTrailJson for the consumer binding. Both reference SemaTrail.Contracts.Target and Condition. Conversation, permissions, raw snapshots and internal capabilities stay on the trusted side. Project only authorized observations and evidence to consumers. The [compatibility examples](../transport-bindings/legacy-1.0.jsonl) MUST round-trip on Runtime and fail on the consumer endpoint. Run bindings/dotnet/verify.sh for managed, trimmed and Native AOT tests. The Node package supports the consumer binding.
