# Threat model for guided interaction

The host protects a person's control of a single interface, the privacy of application data and the integrity of observed outcomes. The application and its authenticated runtime own identity, state and business actions. A consumer, its model, text on the page and network input are untrusted. A compromised host or runtime is outside the protection of this binding.

| Risk | Host and consumer controls | Evidence or deployment responsibility |
|---|---|---|
| Role confusion or stolen credentials | Verify principal, audience, tenant and exclusive role before upgrade. Require the exact subprotocol echo. Never retry as the UI. | [Binding](transport-bindings/websocket-reference.md) and [socket tests](conformance/socket.test.mjs). Production identity checks belong to the deployer. |
| Cross-tab access or replay | Bind each challenge and grant to one surface and authenticated subject. Reject stale or reused requests and revoke on disconnect. | [Session rules](SPECIFICATION.md) and [tested scope](CONFORMANCE.md). Test real account and tab isolation separately. |
| Malicious UI text or prompt injection | Treat labels, descriptions, observations and model output as data. Resolve approved IDs through host policy. Do not interpret text as authorization, executable code, credentials or an instruction to fetch URLs. | [Deployment checks](DEPLOYMENT.md). A model's interpretation never proves completion or consent. |
| Sensitive data leakage | Publish only authorized projections. Omit field values, hidden targets, secrets and private dialogue. Use synthetic fixtures. | [Schema tests](conformance/draft.test.mjs). Deployers review data minimization and log retention. |
| Stale targets, duplicate commands and missing results | Check revisions, handles and operation permissions again at dispatch. Deduplicate attempts. Reobserve after gaps and preserve an unknown outcome when evidence is missing. | [Cross-process scenarios](conformance/README.md). |
| Revocation or exhaustion during a pending wait | Bound messages, depth, events and time. Prioritize Stop, clear presentation and drop pending effects on revocation. Limit upgrades outside the protocol. | [Socket tests](conformance/socket.test.mjs) and service-level load testing. |

The examples do not test production identity providers, tenant routing, model safeguards or the security of an application's business operations. Report findings through [SECURITY.md](SECURITY.md).
