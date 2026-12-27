# SemaTrail 0.6.0 · Application channel

Guided surfaces can opt in to [fixed sequences](../SPECIFICATION.md#guided-sequences). One command groups movement, highlighting, explanation and a final wait. Keep individual commands for unsupported or dynamic steps.

The surface and controller share the same protocol as the consumer and host. This channel uses a single connection. Application permissions apply to every operation. The host MUST enforce authorization for every proposal even when both endpoints use the same library.

## Binding and roles

One authenticated connection belongs to one UI session. Bind the origin, application, build, principal and isolation policy at the host. A browser supplies no trusted identity in a frame. Send one UTF-8 JSON text message per envelope. Use the [structural schema](../schemas/0.6.0/message.schema.json) and the [semantic validation rules](../bindings/dotnet/SemaTrail.Contracts/Runtime/MessageValidator.cs) together. The endpoint determines the role before decoding. Never retry a rejected consumer frame as a surface message. A consumer cannot claim the privileges of a UI, issue host commands or report their results.

| From | Messages | Meaning |
| --- | --- | --- |
| surface | sessionStart | Request mode, application, build and locale. |
| controller | sessionReady | Establish the effective mode, knowledge and command set. |
| surface | userMessage, pause, resume, userIntervention | Private conversation and human control. Resume from fresh state. |
| surface | uiSnapshot, stateChanged | Observations, activations and invalidation. An incomplete snapshot is not proof of absence. |
| controller | agentCommand, cancel, resyncRequired | Authorize one command, request cancellation or require a fresh snapshot. |
| surface | commandAcknowledged, commandResult | Confirm receipt, then report terminal status and observed revision. |
| Either | protocolError, sessionEnd | Signal failure or terminate. Reject disallowed messages in the current state. |

Session IDs MUST match. Commands carry a unique commandId, increasing sequence, expected revision and bounded timeout. Correlate receipt and result by commandId and sequence. Acknowledgement does not prove execution. Reject stale actions and duplicate effects. Refresh observations on invalidation. On interruption stop pending assistance without undoing human actions. The host and UI MUST enforce the effective permissions independently.

## Operations

- getUiState and getAvailableActions provide evidence. A snapshot carries semantic identifiers, control state and operations. Exclude typed values and credentials. Only the authorized UI supplies activation evidence.
- highlight and moveCursor require a target and a duration. explain renders plain text. waitForUser requires exactly one of activated, visible, enabled, scopeActive, routeActive or anyActivated. Match scope, id and optional opaque instance. Observe actual user activity, including a removed first alternative for anyActivated. Visual success alone never proves activation. stop clears assistance.
- navigate, activate, fillField and invokeAction require an isolated demonstration, an explicit allowlist and permitted impact. Only registered logical routes, targets, synthetic sample keys and action IDs are eligible. Sensitive actions remain forbidden. Guided leaves product actions to the person.
- Reject unknown fields, duplicates, versions other than 0.6.0, invalid identifiers and over-limit data. Limits include 262144 UTF-8 bytes, depth 12, 128 characters per ID, 2000 per text, 500 elements, 200 auxiliary entries, 300000 ms per command and 30000 ms per visual effect.

## Implementation

Use SemaTrailJson.Read and Write with Sender.Surface or Sender.Controller, or decode and encode with the matching role in Node. See the [example](../conformance/surface.jsonl). The namespace SemaTrail.Contracts.Runtime groups UI types. Only the application supplies UI evidence. Project the permitted subset to an authorized consumer. Reject all [retired frames](../transport-bindings/legacy-1.0.jsonl) on every channel. Run bindings/dotnet/verify.sh for managed, trimmed and Native AOT tests.
