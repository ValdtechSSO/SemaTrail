# Checking SemaTrail 0.7.0

## Development on main

Run `npm run pack:local` for the [two-package preview](../LOCAL_PACKAGES.en.md). The 0.7.0 sources are available for review on main. The packages are local previews. To reproduce the original public source inventory use the immutable 0.3.0 tag.

## Public source

The review bundle uses an isolated 0.7.0 tag. The build creates the tag in a temporary repository for reproducibility. Each schema uses the corresponding versioned raw GitHub URL as a local lookup key. Validators use bundled files offline. The tag and the [source inventory](review.json) cover protocol sources, licenses, guides, tests and build definitions.

From a checkout, run `python3 release/check.py` with Python 3.11 or later. This checks tracked paths and SHA-256 values, relative links, local schema identities and version metadata. Compare against a separately trusted revision when verifying provenance. The inventory excludes itself and cannot authenticate itself.

The website lives under `website/`. The checkout check verifies its files separately using `release/website.json`. Update the corresponding SHA-256 entries after reviewing any website changes. Protocol archives exclude both the website and its inventory.

CI runs on pull requests and pushes to main. It exercises [portable tests](../conformance/README.md), both consumers and the trimmed and Native AOT contract tests. Tags also produce downloadable schema and source archives with checksums in the workflow run. Package registries are outside this workflow.

## Local reproducibility

The reference build uses macOS ARM64, Python 3.14, Git 2.54, Node 24.18.0, .NET SDK 11.0.101, runtime 10 and a native toolchain. First run the [development commands](../conformance/README.md) with online installation to populate the generic caches. Each invocation uses a fresh temporary tree with offline dependency sources and loopback tests.

```sh
python3 release/build.py
cd artifacts/review/0.7.0
shasum -a 256 -c SHA256SUMS
git bundle list-heads sematrail-0.7.0.bundle
```

The builder compares two package builds, normalizes ZIP metadata and checks the package using an empty consumer cache. It produces source and schema archives, a local preview NuGet package, a synthetic Git bundle, a manifest and checksums. The bundle has an isolated history for reproducibility. Its synthetic commit differs from the public Git tag. Never push the bundle to the public repository. Compare the six outputs after rebuilding from the source ZIP with the same tool versions.

The manifest records the scope of the initial source release. It does not authorize distribution of preview packages or future releases. Keep new versions separate and record the decision in the [change history](../CHANGELOG.md).
