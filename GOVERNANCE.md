# SemaTrail governance

## Responsibility and decisions

Valdtech stewards SemaTrail through [ValdtechSSO](https://github.com/ValdtechSSO). The initial maintainer is [@valdtechsecurity](https://github.com/valdtechsecurity). Maintainers triage issues, review compatibility evidence, manage releases and coordinate [private reports](SECURITY.md). Organization administrators provide continuity if a maintainer is unavailable. Changes to the maintainer roster or this policy require a recorded public decision. A maintainer with a personal or commercial conflict discloses it and recuses themselves. If no eligible reviewer is available, defer the decision.

Open a [public issue](https://github.com/ValdtechSSO/SemaTrail/issues) to propose work. Record normative decisions and rejected alternatives in numbered files under [proposals](proposals), with links to discussion and tests. The initial public draft is the baseline. Editorial changes require maintainer review. Security-sensitive details stay private until coordinated disclosure.

Proposals follow [the contribution process](CONTRIBUTING.md). Publish the rationale, alternatives, compatibility analysis, privacy and security impact, test results and outstanding objections. Allow at least 14 days for public comment on normative changes. Require an independent technical reviewer and a maintainer decision. An author cannot approve their own proposal. Anyone with a material conflict recuses themselves. If objections remain unresolved, defer the change and document what evidence could reopen it. Publish accepted and rejected decisions with dates, rationale and links to the relevant proposal, fixtures and change history.

A change must address an interaction need, preserve human control and work independently of a specific implementation or external agent protocol. Keep transport-specific requirements in the binding. Product features and adapters do not define core behavior. Security fixes may undergo coordinated private review under [SECURITY.md](SECURITY.md). Record the decision publicly after safe disclosure.

## Compatibility and retirement

Protocol, binding, package and application versions advance independently. A version match alone does not grant a profile or permission. Keep the exact schemas, examples and negative fixtures for each released version. Use a new versioned directory for wire changes. Do not silently rewrite old identifiers. Schema identifiers use the version tag in the public repository. Resolve them from a trusted local copy. Preserve the tag and any previously published schema paths.

| Change | During 0.x | From 1.0 |
|---|---|---|
| Changed wire shape, meaning, permission or required behavior | Next minor, with migration fixtures | Next major |
| Compatible opt-in behavior | Next minor, separately negotiated | Next minor, separately negotiated |
| Compatible correction without a wire or authority change | Patch | Patch |
| Editorial clarification | Dated erratum against the original tag | Dated erratum against the original tag |

An added field breaks a closed reader unless a compatible representation was explicitly negotiated. Never send new members to an older reader. If versions do not overlap, decline the operation. For retirement, publish the affected versions, replacement, migration example, rollback procedure and support end date before removal. Retain the prior version through at least one transition release unless a documented security risk requires earlier withdrawal.

## Evidence and publication

Before a release, review the candidate manifest, independent build results, secrets scan, rights, name, disclosure route and [profile matrix](CONFORMANCE.md). Record approval for each remote, distribution and announcement separately. Tag the reviewed source and retain its checksums and test environment. Ship the specification and schemas first, then compatible bindings and consumers. Never reuse a released package version for changed contents. Require evidence from an independently maintained implementation before proposing stable 1.0.

A conformance statement identifies role, exact protocol version, profile set, binding, tested environment, cases and omissions. Evidence for one selection does not cover all subsets. This project has no certification or endorsement program.
