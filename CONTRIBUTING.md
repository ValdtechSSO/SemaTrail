# Proposing changes

Use [issues](https://github.com/ValdtechSSO/SemaTrail/issues) for defects and proposals, or fork the project and submit a pull request against main. By submitting original work you confirm you have authority to contribute it under the [applicable project licenses](LICENSING.md). Identify the source, terms and notices for any third-party material. Keep security reports in the [private channel](SECURITY.md).

For a reproducible defect, record the draft version, role, profile set, binding, expected transition, actual transition and a minimal synthetic example. For a contract change, copy the [proposal template](proposals/TEMPLATE.md) to a numbered Markdown file. State the problem in terms of user interaction. Compare keeping the current contract with the alternatives.

Include positive and rejected messages, old-reader behavior, both peer directions and a runnable scenario. Document negotiation, recovery, authorization and data minimization. A reference library change alone cannot redefine the protocol. Keep product integrations outside the normative material. Identify the origin and rights of all contributed material. Exclude real credentials, customer traces, unreleased product source and unlicensed third-party content.

Run `npm test`, `npm run cross` and `bindings/dotnet/verify.sh` from the root after installing the locked development dependencies. Document untested platforms. Update the [matrix](CONFORMANCE.md), [changelog](CHANGELOG.md) and the reviewed release inventory when applicable. [Governance](GOVERNANCE.md) defines review and retirement.

## Review checklist

Install Node 24 and .NET 10 with a native compiler. Run `npm ci --ignore-scripts --no-audit --no-fund` before the checks above. Use `python3 release/check.py` to validate the source inventory. For changed inputs update their SHA-256 values in `release/review.json` after inspecting each change. Include new project files and remove deleted paths. Preserve sorted keys and two-space indentation. A maintainer reviews both the diff and inventory. CI does not approve the contents on behalf of reviewers.

For normative changes allow at least 14 days for feedback. Include a migration example for incompatible changes. Treat people respectfully and discuss behavior and evidence. Do not share personal or confidential material in issues, tests or logs.
