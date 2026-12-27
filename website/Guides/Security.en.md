# Security and consent

Keep identity, authorization and business outcomes in the application. Bind a short-lived grant to one surface and let the person stop guidance at any time.

## Who can send each message

In SemaTrail 0.7.0 the authenticated channel fixes the sender's role before message validation. An external consumer can propose a step. The controller checks permissions and the revision before issuing a command. Only the bound UI can report the person's action.

Snapshots attached to a question or wait result stay on the [application channel](/runtime). An external consumer receives only the view the host authorizes. After a pause or loss of context, observe the UI again without repeating a completed action.

## Before deployment

Treat model output and UI labels as untrusted data. Do not copy browser credentials, private messages or field values into the catalog. Recheck the target and current revision before every effect.

- [Threat model](/threats)
- [Production deployment checklist](/deployment)

## Report a vulnerability

[Send a private report](https://github.com/ValdtechSSO/SemaTrail/security/advisories/new) with the version and a minimal synthetic example. Remove tokens, cookies and user data. See the [security policy](https://github.com/ValdtechSSO/SemaTrail/blob/main/SECURITY.md) for support and response targets.
