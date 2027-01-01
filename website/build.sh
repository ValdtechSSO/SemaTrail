#!/usr/bin/env bash
set -euo pipefail
# Keep the MSBuild project graph on one physical path, including macOS /var aliases.
cd -P "$(dirname "$0")"
rm -rf -- out/web out/site
dotnet publish Client -c Release -o "$PWD/out/web"
dotnet publish Server -c Release -p:UseAppHost=false -p:DebugType=None -o "$PWD/out/site"
mkdir -p out/site/wwwroot
cp -R www/. out/site/wwwroot/
cp -R out/web/browser out/site/wwwroot/
# Only the selected public sources become server-side documentation.
ref=out/site/Reference
mkdir -p "$ref/transport-bindings" "$ref/runtime" out/site/wwwroot/schemas
cp -R Guides out/site/
cp ../{SPECIFICATION,INTEGRATION,DEPLOYMENT,THREAT_MODEL,GOVERNANCE,CONTRIBUTING,LOCAL_PACKAGES,LOCAL_PACKAGES.en}.md "$ref/"
cp ../transport-bindings/websocket-reference.md "$ref/transport-bindings/"
cp ../runtime/README.md "$ref/runtime/"
cp -R ../schemas/0.7.0 out/site/wwwroot/schemas/
# Preserve pre-existing schema URLs for clients pinned to the original draft.
cp -R Reference/schemas/0.3.0 out/site/wwwroot/schemas/
cp LICENSE.txt out/site/wwwroot/
cp -R LICENSES out/site/wwwroot/
cp THIRD_PARTY.md out/site/wwwroot/THIRD_PARTY.txt
python3 tools/contacts.py
