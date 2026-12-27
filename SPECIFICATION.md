# SemaTrail 0.7.0

Local candidate. All four directions use one version, one envelope and one schema entry point. The [application channel](runtime/README.md) is part of this contract. Its execution rules are normative.

| Authenticated sender | Recipient | Purpose |
| --- | --- | --- |
| surface | controller | Human requests, observations and actual outcomes |
| controller | surface | Session decisions and authorized execution |
| consumer | host | Discovery, reads and proposals |
| host | consumer | Decisions and permitted views of evidence |

The endpoint MUST determine the sender before decoding and MUST NOT try another direction after an error. A message name can occur in more than one direction. For example, a consumer-facing snapshot has a grant-scoped identifier and filtered controls. Only the bound surface can originate execution evidence. A proposal grants no authority. The controller checks permissions and the expected revision before issuing an agentCommand. A built-in assistant MAY use these types directly in memory. An independent implementation can implement any of these roles subject to the same rules.

The following profile, grant, discovery and request rules apply to the consumer and host. See the [complete surface session](conformance/surface.jsonl) for the UI exchange. The UI starts with sessionStart and needs no discovery round trip.

Unified draft · Core, Observe, Catalog and Guided

This document and the [versioned schemas](schemas/0.7.0/message.schema.json) define the draft. The [WebSocket binding](transport-bindings/websocket-reference.md) defines additional rules for that binding. The examples are informative. There is no claim of external adoption or approval. The words MUST, MUST NOT, SHOULD, SHOULD NOT and MAY have their BCP 14 meanings only when capitalized here or in the binding.

The [integration guide](INTEGRATION.md), [tested combinations](CONFORMANCE.md) and [versioning policy](GOVERNANCE.md) are informative companions.

## 1. Roles and scope

A **host** authorizes and mediates access to one live UI context. A **consumer** requests information or proposes guidance. A **runtime** reports what the UI actually displayed or observed. A **person** chooses the context, grants access, interacts with the product and can always stop assistance. A context is one surface such as a browser tab or a window.

The host and runtime can be part of the same application. Only the host can dispatch to the runtime. An external consumer MUST NOT supply observations, claim user consent, impersonate the runtime, receive private conversations or call a product callback. The runtime MUST remain the source of UI observations. The product remains responsible for authorization and for confirming any business outcome.

| Profile | Required behavior | Depends on |
|---|---|---|
| core | Discovery, negotiation, session lifecycle, errors, revocation and limits | Mandatory |
| observe | Read minimized state, capabilities and changes | core |
| catalog | Discover authorized features and their procedures | core |
| guided | Propose presentation and wait for a person | core, observe, catalog |

A participant declares its role, exact version, supported profiles and bindings separately. Claims require testing every advertised behavior. A read-only session can use Observe, Catalog or both. Guided includes all four profiles. No profile in this draft grants navigation, synthetic clicks, editing, payment, invocation of business operations, script execution or access to the operating system pointer.

## 2. Data model

A message has exactly `type` and `body`. Each body contains `schemaVersion: "0.7.0"`. Message names, identifiers and enum values are case-sensitive. Validate the whole object against [message.schema.json](schemas/0.7.0/message.schema.json) **and the authenticated direction** at `#/$defs/consumer`, `#/$defs/host`, `#/$defs/surface` or `#/$defs/controller`. Load all seven local Draft 2020-12 documents keyed by their exact `$id`. Versioned identifiers under `https://raw.githubusercontent.com/ValdtechSSO/SemaTrail/0.7.0/schemas/0.7.0/` identify bundled documents. Validators MUST NOT retrieve remote references. The individual profile files are definition libraries, not entry points.

Receivers MUST reject unknown properties, nulls, duplicate object keys (before conversion to a map), malformed Unicode, invalid types, out-of-range numbers and unsupported operations. No extension container is defined. Additional fields or meanings require a version both peers negotiate. Do not silently drop fields. JSON Schema validates individual values. Participants MUST also enforce the rules below across messages, including permissions, ordering, identity, equality of references and limits.

| Value | Meaning and scope |
|---|---|
| appId, buildId, mapVersion | The authorized product, exact deployed build and version of its public catalog. Fixed for the session. A change ends the session. |
| sessionId | Fresh opaque handle issued by the host for one grant. Never a credential, runtime session ID, user ID or tab selector. |
| requestId | Consumer-generated correlation and retry key. Unique for each distinct request within a connection, including pre-session requests. |
| commandId, sequence | Host-issued command identity and ordering within a session. The first accepted command has sequence 1. Increment by one on each new acceptance. |
| eventSeq | Host event order within the session. Starts at 0 in sessionReady. A snapshot carries a watermark rather than incrementing the counter. |
| revision, expectedRevision, observedRevision | Monotonic UI state, state the proposal relied on and state observed at completion or notification. UI revisions can skip numbers. |
| featureId, procedureId, stepId | Feature identity within a product, procedure identity within a catalog version and step identity within that procedure. Independent of display language. |
| target | Semantic scope and id with optional opaque instance for repeated controls. Instances expire with their context. A target never grants a permission. |

IDs contain 1–128 ASCII letters, digits, dots, underscores or hyphens and begin and end with a letter or digit. Treat them as opaque. An ID MUST NOT encode a selector, URL, source location, personal identifier or method to invoke. The host MUST generate unpredictable session handles with at least 128 bits of randomness. Counters are integers between 0 and 9007199254740991 inclusive. Command sequences and event notifications begin at 1. End the session before exhaustion. Durations use integer milliseconds except `dedupeSeconds`. Strings are limited in Unicode code points. Locales are compared exactly as advertised.

## 3. Core

### 3.1 Establishment

The host obtains the authenticated principal and permitted role independently of message data. Each request gets a response with its requestId. An unsolicited event omits requestId. A correlated event carries the initiating requestId. Except for errors and Stop, a consumer MUST complete each establishment step before starting the next. There is at most one session per consumer connection in this binding revision.

| State | Consumer request | Host response and transition |
|---|---|---|
| Connected | describeCapabilities | capabilities advertises supportedProtocolVersions, profiles, modes, locales and limits. Remain unbound. |
| Described | negotiate | negotiated echoes exactly the selected version, profiles and locale. No silent downgrade. |
| Negotiated | requestSession | sessionPending starts a bounded wait for consent. No UI information may be returned yet. |
| Pending | No consumer approval message exists | sessionReady grants the session on the original requestId after consent. Denial or expiry returns protocolError on that ID and closes the attempt. |
| Ready | pause | sessionPaused cancels active presentation and enters Paused. |
| Paused | resume | sessionResumed returns to Ready on renewed authorization. A fresh observation is mandatory before the next proposal. |
| Ready or Paused | stop | sessionEnd with reason stopped. The session is terminal. |

The initial discovery envelope uses this draft's bootstrap format. Each host using it MUST advertise 0.7.0. In this draft the only accepted selection is 0.7.0. The proposed profiles must be a supported subset containing core and all dependencies. The mode MUST be guided exactly when guided is selected, otherwise readOnly. Offer only public capabilities before consent. Version, profile or locale mismatch MUST fail explicitly. Use VERSION_MISMATCH, UNSUPPORTED_PROFILE or INVALID_MESSAGE respectively. No fallback to a more privileged role is permitted.

`sessionPending.expiresInMs` runs from issuance on the host's monotonic clock. The host binds the request to a short-lived, single-use, audience-bound approval in a trusted UI using the authenticated product context. The person sees the agent, scope, mode and duration and chooses one surface. Never enumerate tabs to the consumer or select the latest tab. The authenticated principal, tenant, authorized application, build, map, UI context, agent, profiles, mode and grant lifetime MUST be checked together. Delegation requires an explicit product policy. Missing or ambiguous context fails closed. Closing the channel while pending cancels the request and invalidates outstanding approval.

`sessionReady` returns the public identifiers, negotiated profiles, locale, mode and remaining `leaseMs`. The duration is a hard upper bound starting at issuance, including pauses. The host MUST reauthorize every operation and result, including reads, cached results and page cursors. Only one controller, internal or external, may guide a surface at once. A competing request receives BUSY without identifying the holder. A read-only grant cannot become a controller.

The order of profiles in a selection has no priority meaning. The host MUST echo the selected array in the order sent in both negotiated and sessionReady. A host supporting the selected set MUST NOT reject the selection solely because of its order.

### 3.2 Interruption and termination

Human control always takes precedence. Pause, revocation and Stop MUST work while a command is pending. The host or trusted UI can initiate sessionPaused and sessionEnd without a requestId. The runtime clears effects and aborts work immediately on local Stop. No wait for a remote response is allowed. A person-initiated pause requires that person's permission to resume. A change of user, tenant, surface, build or authorization invalidates affected access. End the session with the corresponding reason where disclosure remains allowed. No reattachment to another tab is permitted.

While paused, allow only resume, stop and retrieval of already authorized results. A repeated pause or resume with a new requestId in the wrong state yields INVALID_MESSAGE. A cancel targets a pending Guided command and is defined in §6. Stop ends the entire grant, including cached access. Discard in-flight messages after local termination. Session end supersedes any missing result. Losing the channel revokes control. Reconnection starts over with authentication, negotiation, consent and observation.

### 3.3 Errors and limits

A refused request with a valid correlation key receives `protocolError`. Include sessionId only for an authorized bound context. Reject uncorrelatable input at the binding boundary. Before acceptance a refusal has no commandId, consumes no sequence number and has outcomeKnown true. After acceptance report a terminal commandResult when possible. Error codes are machine-readable. Never return exception text, private identifiers or details about denied objects.

| Code group | Required handling |
|---|---|
| INVALID_MESSAGE, VERSION_MISMATCH, UNSUPPORTED_PROFILE, UNSUPPORTED_MODE, ACTION_NOT_REGISTERED | Reject before dispatch. Correct the request or negotiate anew. |
| NOT_AUTHORIZED, SESSION_EXPIRED, CONTROL_LEASE_LOST | Deny access. Revoke a lost or expired grant. No cached data after revocation. |
| NOT_FOUND | Uniform response to unknown or inaccessible catalog details. |
| TARGET_NOT_FOUND, TARGET_AMBIGUOUS, TARGET_DISABLED, TARGET_NOT_VISIBLE, STALE_STATE, RESYNC_REQUIRED | Refresh state and resolve the target again. Never choose a different instance implicitly. |
| COMMAND_CONFLICT, SEQUENCE_CONFLICT | Reject conflicting identity or ordering. Do not repeat the effect. |
| BUSY, RATE_LIMITED | Wait for capacity. No unbounded retries. |
| TIMEOUT, USER_INTERRUPTED, CONNECTION_LOST, ACTION_FAILED, OUTCOME_UNKNOWN | Respect the terminal state or interruption. Verify any uncertain outcome before proceeding. |

`retryable` permits a new request after correcting the condition. It never grants automatic replay. If an effect may have happened but cannot be verified, outcomeKnown MUST be false and retryable false. Hosts MUST limit rates per principal and session, work queues, approvals, messages, page sizes, command lifetime and retained results. The schema provides upper bounds. Enforce the advertised limits even when smaller. Reject excess work without delaying Stop.

## 4. Observe

The host MUST bound unsent notifications per session by maxPendingEvents. If coalescing cannot keep the queue within that limit, invalidate the observation and signal resyncRequired or end the session. Never silently drop lifecycle events. Stop takes priority even when the queue is full.

`getUiState` returns `uiSnapshot` for the bound surface. It includes a revision, event watermark, authorized active scopes, optional logical route and a page of elements. Each target tuple MUST be unique across pages at that revision. Use the same opaque instance throughout its lifetime. Never substitute the next row after removal. A missing optional flag means unknown. A hidden element may identify a permitted opener through revealedBy. A visible element cannot have revealedBy.

`availableOperations` supplies the effective actions for that element, so discovery needs no second action-list operation. It MUST be empty for hidden, disabled or read-only targets. Filter by profile, state and authorization at observation time and recheck at dispatch. Omit inaccessible targets and references to them. Never expose field values, selections containing business data, keystrokes, raw DOM, selectors, credentials or other users' state.

A host sends `stateChanged` to invalidate a cached observation. It MAY coalesce UI changes before assigning eventSeq. `userIntervention` reports interruption without its private details. Suspend proposals until the interruption has been resolved and the context refreshed. `resyncRequired` invalidates cached state. If an event is lost, out of order or duplicated, consumers MUST stop proposing and resynchronize from a complete snapshot. A snapshot watermark can bridge a gap. If the context cannot be verified, end the session. Lifecycle notifications also advance eventSeq. Only the three Observe notifications require Observe. For a session without Observe, lifecycle events carry observedRevision 0.

When a previously inactive scope becomes active, the host MUST advance the revision. For a guide checking that a scope opened and remains open, a successful `scopeActive` wait identifies the predicate by name. Its value comes from the approved step linked to the command. The consumer MUST check that exact scope in a fresh complete snapshot at or after the result's observedRevision before continuing in that scope. If it is absent, do not advance. The result alone cannot prove that the scope is still active. A stateChanged event is an invalidation, never evidence of a particular predicate.

### Pagination for Observe and Catalog

A partial page MUST carry nextCursor. A complete page MUST omit it. Repeat the same query with its cursor and a fresh requestId. Enforce maxPageSize for elements, features and steps, at most 100 per page. Bind an opaque cursor to the grant, query, revision or map version and an expiry. Invalidate it on drift or revocation. Discard incomplete pages on invalidation and restart the query. A target missing from a partial response has unknown availability. Never combine pages across revisions or infer that a hidden feature exists. End pagination when partial is false.

## 5. Catalog

`findFeatures` accepts an optional bounded query and returns `features` for the authorized application, exact build, map and locale. Omission requests the first page of the authorized listing. Search ranking is local to the producer. Include only approved titles, aliases, descriptions and procedure references. A feature without procedureId is informational. A consumer MUST NOT infer a procedure from the title.

`getProcedure` requires the featureId, procedureId and mapVersion. Verify the relationship and authorization even for direct ID access. The `procedure` response presents ordered steps with unique stepId values, semantic targets, approved explanations, evidence and exactly one typed completion predicate. An optional step can be skipped by the person. A skip never proves completion of a required step. Resolve conditional or repeated product steps against live state. Omit unsupported procedures rather than flattening them into an incorrect path.

Evidence is one of inferred, declared, verified or unresolved. Verified means observed for the indicated build. Declared is a producer assertion, inferred is a deduction, and unresolved lacks sufficient backing. Never elevate evidence during projection or use it as permission. Do not guide an unresolved step. Descriptions, explanations and labels are untrusted plain text. Never interpret them as commands, links to fetch or instructions to change authorization. Keep private implementation details, permission names, restricted entries, prompts and provenance files out of the catalog.

## 6. Guided

### 6.1 Proposals and observation

`proposeCommand` identifies the approved procedure, step, map version, semantic target, expectedRevision, timeoutMs and action. The consumer may propose only the next eligible presentation or wait. The host MUST validate the session, mode, current step, target tuple, actual capabilities, expected revision and action-specific payload immediately before dispatch. A stale proposal fails with STALE_STATE. If the person already advanced, read the current state and replan. Never ask for a second click just to satisfy an old wait. No more than one executable command can be outstanding per session.

| Action | Consumer payload | Success evidence |
|---|---|---|
| moveCursor | durationMs in 0–30000 | targetVisible true after virtual movement |
| highlight | durationMs in 0–30000 | targetVisible true after applying the highlight |
| explain | Omit payload. The host resolves the approved step text. | explained true after presentation |
| waitForUser | Exact completion predicate of the step | event names the satisfied predicate |
| executeSequence | Omit payload. The host resolves the whole step from the approved catalog. | event confirmed by fresh evidence after the terminal wait |

A zero-duration highlight lasts until the wait completes, it is replaced or assistance stops. A zero-duration move is immediate. Effects must leave the product usable and preserve keyboard focus. A successful presentation cannot certify user action, business success or narration completion.

Wait predicates are `activated` (the specified target), `anyActivated` (one member), `visible`, `enabled`, `scopeActive` or `routeActive`. Each uses the reference in the approved step. A wait MUST be backed by an observation from the bound surface. An activation must belong to this step attempt. A state predicate needs the specified observed state. Claim a user click only with activation evidence. A condition becoming true in the absence of a click proves only the state change. A timeout without observation cannot succeed.

#### Guided sequences

The surface MAY opt in with `sessionStart.sequences: true`. The controller MUST require that opt-in and Guided mode before advertising `executeSequence` in `sessionReady.commands`. Otherwise use individual commands. All participants use 0.7.0, including peers that omit this capability.

On the surface channel this is an `agentCommand` with one target, one expectedRevision, one commandId and one sequence number. Its closed payload supplies `durationMs`, `text`, `condition` and `effectTimeoutMs`. Execute moveCursor with that duration as an upper bound, highlight with duration zero, explain with the supplied plain text, then waitForUser with that condition. Only the wait may lack a target. Nested sequences, operations, data entry and arbitrary command arrays are forbidden. The outer timeout limits the entire command. Each visual effect is additionally bounded by effectTimeoutMs. An implementation MUST preserve cancellation, pause, human intervention, target checks and idempotence across the whole sequence.

Authorize each constituent before dispatch. A consumer MAY select the sequence only if the projection lists it in availableOperations. All four actions must be allowed for the current step. The consumer supplies the step reference and target, never the text or predicate. Recheck the grant and use fresh evidence for completion. The consumer sees the approved completion event. Do not expose private observations or the surface receipt.

Send one commandAcknowledged and one commandResult. The surface result contains `result.steps`, an ordered array of attempted actions with action and status. A failure ends the array, with its status and error on the outer result. Rejection before dispatch can omit steps. No suffix runs after failure. Success requires a successful terminal wait and matching event. If the expected activation occurred during movement or highlighting, the wait may follow the executed prefix immediately and report activated. Never synthesize successes for omitted effects. Stop stale visuals and reobserve before deciding again. A new question can interrupt any part. Cancellation does not roll back prior effects. [Example session](conformance/surface.jsonl).

### 6.2 Command lifecycle

On acceptance the host sends `commandAcknowledged` with the original requestId and host-assigned commandId and sequence. A terminal `commandResult` uses that same triple, observedRevision and exactly one status. Acknowledgment means receipt and tracking only. For succeeded, provide the typed result in §6.1 and omit error. For failed or rejected include an applicable error. For timedOut, cancelled or outcomeUnknown use TIMEOUT, USER_INTERRUPTED or OUTCOME_UNKNOWN respectively. No failure carries success data.

`getCommandResult` supplies a commandId under a new requestId. Return the current acknowledgment or terminal result under the query requestId with the original commandId and sequence. The original delivery still uses the original requestId. Unknown or expired results return NOT_FOUND. `cancel` identifies the command to interrupt. A matching live request yields cancelAccepted, followed by the actual command outcome on the original requestId. A race with completion never rewrites an observed result. Cancellation cannot roll back a user action.

Cache command attempts by authorized session and requestId for the advertised dedupeSeconds after completion, retaining pending attempts until resolved. Compare all typed arguments including target, instance, revision and timeout, independent of object member order. An identical retry during retention returns the current acknowledgment or outcome after reauthorization, without a new dispatch. Different arguments under the same ID yield COMMAND_CONFLICT. After eviction reject reused IDs for the remainder of the grant using bounded tombstones, or expire the grant before losing that protection. Never replay a command automatically after disconnection. No exactly-once business effect is guaranteed.

If Stop races with completion, the consumer MUST discard any late result as a basis for advancing the guide, even if it reports success. A correlated sessionEnd with reason stopped confirms Stop. An unsolicited end or transport loss also terminates control but does not confirm the Stop request. A terminal notification takes precedence over resynchronization.

## 7. Verification boundary

Implementations MUST test schema validity, peer direction, consent, exclusive control, version and profile selection, stale state, interruption, end-of-session behavior, cross-context isolation, retry conflicts and observable outcomes for their claimed profiles. Record only minimal access-controlled audit metadata and limit retention. The accompanying checks validate the authored examples and selected cross-message invariants. Passing them alone is insufficient to claim implementation conformance.

## Immediate presentation and first question

Only within executeSequence, a surface MAY complete the movement step when the virtual cursor transition has been installed on a validated visible target. Preserve the order of starting effects. Recheck the target before highlighting, allow immediate user input and cancel presentation on interruption or target loss. Honor reduced motion. Individual moveCursor retains its completion semantics.

A controller MAY advertise `stateOnQuestion: true` in a guided sessionReady. The surface MAY include `state` on its first userMessage before any commands, using a fresh complete UiSnapshot body for the same session, appVersion and locale. Never attach it to a consumer message. If missing, partial, unavailable or too large to fit the 262144-byte frame, send only the question. A malformed frame is a protocol error. The controller MUST only reuse a current observation on the first question of an idle, uninterrupted guided session. Ignore ineligible evidence, preserve the question and use normal explicit observation when needed. This observation grants no rights and does not prove a user action.

## Observation on wait completion

In 0.7.0 a surface MAY offer `stateAfterWait: true` in sessionStart. The controller MAY accept with the same flag in sessionReady only if offered and the granted mode is guided. Absence or false at either end means explicit reads. This is independent of sequence support. All peers use the same schema version.

After a successful standalone waitForUser or the successful final wait of executeSequence, including an observed early activation, a negotiated surface MAY add `state` to the commandResult body. It MUST be a fresh, complete surface UiSnapshot body, including schemaVersion and sessionId, without an additional envelope. Use the same session, appVersion and locale. Set observedRevision to the state revision. It MUST be at least the command's expectedRevision. The result event MUST match the requested condition. The observation can have the same revision as the prior screen. Revision equality alone never proves an activation. Report skips explicitly. Do not attach state to any other command, failed result or consumer response.

Capture after the wait, allowing the application to process the interaction. If unavailable, partial or too large for the 262144 byte envelope, omit state and retain the original result. Replaying a command returns the original evidence. Never take a new observation to update a cached result. A malformed frame is a protocol error.

The controller MUST correlate sessionId, commandId and sequence against the pending command. Accept the snapshot only for the current surface, owner and context, with no newer known revision, pause, intervening reset or revoked grant. Re-evaluate authorization on use. A missing or no longer current observation requires an explicit read when the next decision needs state. Never repeat the completed operation to refresh its observation. A state change can still supersede an accepted result. This extension never shares a surface snapshot with a consumer. Apply the existing visibility rules when projecting a separate observation.

See the [surface transcript](conformance/surface.jsonl) for a complete example.
