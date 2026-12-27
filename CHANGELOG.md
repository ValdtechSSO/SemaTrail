# Change history

## Unreleased · 0.7.0 local candidate

- A guided controller can accept a complete observation on the first question. An animated sequence can present the guidance while the cursor travels. Explicit reads and blocking adapters remain available.
- Upgrade all peers together. Local packages only.

## 0.6.0 local candidate

- Negotiate `stateAfterWait` on guided sessions. A successful wait can return a complete surface snapshot in its result. Consumers still receive only their authorized projection.
- Explicit observation remains available. Upgrade all peers together. Local packages only.

## 0.5.0 local candidate

- Guided surfaces may opt in to a fixed `executeSequence` command with one receipt and a terminal outcome listing attempted effects. Existing individual actions remain available.
- Upgrade all peers together. Consumer proposals reference the authorized procedure. The controller supplies text and the completion condition.
- Local candidate only. No package or source publication approval.

## Superseded · 0.4.0 local candidate

- Unified application, controller, consumer and host messages under one schema entry point and one version. Added a shared UI transcript and role-specific tests in both packages.
- Breaking change. Upgrade widget, host and consumers together. All roles reject historical messages.

## Superseded · Native Runtime candidate

- Added the Runtime 1.0 profile in .NET preview.5. Targets and completion conditions are shared with the consumer binding. Existing consumer roles and schemas are unchanged.

## Local distribution preview

- Added a local Node.js SDK, generated TypeScript declarations and offline validation for individual frames and example-style sessions.
- Added [isolated package installation checks](LOCAL_PACKAGES.en.md) for both ecosystems. The wire schemas and .NET 0.3.0-preview.2 contracts are unchanged.

## 0.3.0 · First public draft · 2026-12-27

- Published the specification, six schemas, synthetic examples and cross-process checks under the [project licenses](LICENSING.md).
- Moved schema identifiers to the versioned public source. Upgrade both peers following the [transition guide](INTEGRATION.md#transition-from-private-drafts).
- Adopted public governance, private vulnerability reporting, deployment guidance and a threat model.
- Added continuous integration and a reproducible local preview package. This draft does not publish to package registries.

## 0.2.0 · SemaTrail private working draft

The external protocol now uses `sematrail.consumer.v1`, schema version `0.2.0` and local schema identifiers under `https://sematrail.example/0.2.0/`. The .NET package and namespace are `SemaTrail.Contracts`. Upgrade both peers together using the [migration example](INTEGRATION.md#transition-from-private-drafts). The 1.0 runtime channel is unchanged.

## 0.1.0 · Private working draft · 2026-12-27

First local review snapshot. The normative text was drafted on 2026-12-26.

- Defined Core, Observe, Catalog and Guided, with scoped grants, human interruption, correlated outcomes and recovery.
- Added six offline JSON Schemas, a WebSocket reference binding, six synthetic conversations and rejection cases.
- Added a synthetic JavaScript host, TypeScript consumer, independent C# runner and optional .NET 10 contracts package 0.1.0-preview.1.
- Documented [integration and migration](INTEGRATION.md), [tested combinations](CONFORMANCE.md), governance and reproducible local packaging.

The legacy runtime remains on its original 1.0 wire format. This snapshot adds no business action capability. The local tag identifies a review artifact. That initial draft remained private and had no third-party certification.
