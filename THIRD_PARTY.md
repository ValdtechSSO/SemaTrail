# Dependency inventory

The [npm lock](package-lock.json) resolves the following tools and transitive dependencies. The release check compares each installed manifest, version, declared license and presence of a license file. The archives include the lock and project sources. They exclude installed dependencies, native build outputs and toolchains.

| npm dependency | Locked version | Declared license |
|---|---|---|
| @types/node | 24.10.1 | MIT |
| @types/ws | 8.18.1 | MIT |
| ajv | 8.20.0 | MIT |
| fast-deep-equal | 3.1.3 | MIT |
| fast-uri | 3.1.9 | BSD-3-Clause |
| json-schema-traverse | 1.0.0 | MIT |
| jsonc-parser | 3.3.1 | MIT |
| require-from-string | 2.0.2 | MIT |
| typescript | 5.9.3 | Apache-2.0 |
| undici-types | 7.16.0 | MIT |
| ws | 8.21.3 | MIT |

The Node.js preview depends on ajv, jsonc-parser and ws at the versions above. The tarball excludes installed dependencies. The .NET package targets net10.0, uses the platform JSON APIs and declares no NuGet package dependencies. The .NET SDK, runtime, native compiler, linker and Node.js are separately installed tools. If distribution ever includes their outputs or vendored dependencies, review those terms and notices separately. The [project licenses](LICENSING.md) cover original material. CI uses GitHub-hosted actions pinned to individual commits. Those tools are not bundled in the source or contract package.
