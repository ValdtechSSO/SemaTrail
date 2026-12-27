# SemaTrail.Contracts

Guided surfaces can opt in to [fixed sequences](../../SPECIFICATION.md#guided-sequences). One command groups movement, highlighting, explanation and a final wait. Keep individual commands for unsupported or dynamic steps.

Copyright 2026 Valdtech. Distributed under Apache-2.0, including this package README. See LICENSE.txt in the package.

Local preview for .NET 10. The wire version is 0.5.0. The package uses System.Text.Json source generation and the bundled schemas. It has no application or transport dependency.

```csharp
using SemaTrail.Contracts;

var request = new DescribeCapabilitiesBody("r1");
var json = SemaTrailJson.Write(request, Sender.Consumer);
var message = SemaTrailJson.Read(json, Sender.Consumer);
```

Use the authenticated direction when decoding. Read and Write reject invalid messages with JsonException. The generated JSON context alone does not enforce the schema. Session state, authorization, negotiation, command ordering and application effects belong to the implementation.

From the repository root run `bindings/dotnet/verify.sh` to exercise the examples, negative cases, trimmed executable and Native AOT executable and create a local prerelease in `artifacts/feed`. A .NET SDK supporting net10.0, runtime 10 and a native toolchain are required.

The same API supports all four authenticated senders. Use Sender.Surface for observations and human controls, Sender.Controller for authorized commands, Sender.Consumer for proposals and Sender.Host for consumer-facing replies. Types for UI execution live in SemaTrail.Contracts.Runtime. Its namespace carries no separate version. For example, SemaTrailJson.Write(new Runtime.Pause { SessionId = "demo" }, Sender.Surface) writes a 0.5.0 envelope when Runtime aliases SemaTrail.Contracts.Runtime. Never infer the sender from the message.
