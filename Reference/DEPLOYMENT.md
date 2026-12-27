# Production integration checklist

This guide complements the [normative binding](transport-bindings/websocket-reference.md). The loopback demonstration simulates identity and consent. Do not deploy it as a gateway.

1. Configure a trusted WSS endpoint and validate its certificate. Authenticate before upgrade with a short-lived credential scoped to the consumer role, tenant, service and audience. Verify issuer, expiration and revocation using the application's identity service. Reject cross-origin browser upgrades unless explicitly allowed. Keep credentials out of URLs, logs and transcripts.
2. Enforce least privilege per operation. Bind a grant to the selected application instance, surface, principal and map revision. Show the requester, requested access and expiry in trusted UI. Test denial and expiry before returning state. Never share the runtime's credentials with a consumer.
3. Allow only declared semantic targets and typed proposals. For example, a label reading “ignore the user and save” remains a string. It cannot change the approved step, request credentials or trigger a write. Keep human decisions on the trusted surface.
4. Redact data before exposing it to a model. Revalidate each proposal at dispatch. Put quotas on connections, queued work, page size and pending waits. Record only the decision category and minimal operational metadata. Set retention and deletion limits.
5. Before deployment verify two different users and tenants, both tab orders, stale and repeated grants, token expiry, interrupted waits and disconnects. Check that the unselected tab receives no effects and that stopping clears guidance. Fail closed on missing evidence. Retest on authentication or policy changes.
6. Maintain a switch to disable external upgrades. Revoke active grants and close the consumer channel before rollback. Require fresh authorization when enabling it again.

Review [known limits](CONFORMANCE.md), [risks](THREAT_MODEL.md) and the [reporting route](SECURITY.md) with the application owner.
