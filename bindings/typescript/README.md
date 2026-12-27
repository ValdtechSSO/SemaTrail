# @sematrail/core

Guided surfaces can opt in to [fixed sequences](../../SPECIFICATION.md#guided-sequences). One command groups movement, highlighting, explanation and a final wait. Keep individual commands for unsupported or dynamic steps.

Local preview for Node.js 24 and TypeScript 5.4+. SemaTrail wire version 0.6.0.
Copyright 2026 Valdtech. Distributed under Apache-2.0. See LICENSE.txt.

```js
import { encode, decode, protocolVersion } from '@sematrail/core';
const text = encode('consumer', {
  type: 'describeCapabilities',
  body: { schemaVersion: protocolVersion, requestId: 'r1' }
});
console.log(decode('consumer', text).type);
```

Derive the sender from the authenticated channel. The codec checks the exact JSON text, direction and bundled schemas offline. The optional third argument reduces the default 262144-byte frame limit. The TypeScript declarations describe message shapes. Always validate runtime input.

```js
import { runGuide } from '@sematrail/core';
const result = await runGuide({
  endpoint: process.env.TRUSTED_ENDPOINT,
  locale: 'es-ES',
  query: 'Añadir cliente'
});
console.log(result.outcome, result.stopped);
```

Choose the trusted endpoint in your application. Use WSS in production. The optional token is sent only over WSS, redirects are disabled and cleartext is limited to loopback. The reference consumer requests consent, guides one procedure and stops. It supports scope activation and control activation. An observed action does not prove a business transaction.

Use `sematrail validate --from host frame.json` or `sematrail validate --transcript session.jsonl`. A dash reads stdin. The transcript check expects one complete example-style session with one object per line containing only `from` and `message`. It checks correlation and ordering for the reference flow. It cannot verify authentication, user intent or the physical UI. Exit codes are 0 for a pass, 1 for invalid input and 2 for usage or I/O errors.

Use surface for UI reports and controller for authorized commands. Use consumer for proposals and host for filtered replies. Each uses the same protocolVersion. The CLI accepts all four directions.
