# Security reports

Use [Report a vulnerability](https://github.com/ValdtechSSO/SemaTrail/security/advisories/new) in GitHub's private security advisory interface. Sign in, open the repository's Security tab and check that the form is private before sending details. If the form is unavailable, request a private contact from the maintainer without disclosing the issue. Never include a vulnerability report, credentials or session data in a public issue.

Valdtech's project maintainer (@valdtechsecurity) coordinates intake. Repository administrators are the backup. We review reports against the latest public draft (currently 0.3.x) and the main branch. Previous private drafts are outside public support. We aim to acknowledge reports within five business days and provide a triage update within ten. These are best-effort targets. The examples use synthetic data and do not provide production authentication.

Describe the affected revision, profile, role and binding, the expected boundary, the observed impact and the shortest synthetic reproduction. Use an isolated test surface. Remove personal data, tokens, cookies, product logs and session handles. Do not test against another person's application.

The receiving maintainer should acknowledge privately, assess affected versions, coordinate containment with implementers and add a regression case. Revoke exposed grants and credentials. Agree on disclosure timing with the reporter. Publish a sanitized advisory with mitigations, affected versions, fixed artifacts and credit by consent once disclosure is safe.


See the [threat model](THREAT_MODEL.md) and [deployment checklist](DEPLOYMENT.md).
