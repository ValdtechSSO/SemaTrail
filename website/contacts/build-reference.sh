#!/usr/bin/env bash
# Build with the released SDK feed. Keep all private packages and settings out of the build.
set -euo pipefail
kit=$(cd "${1:?Pass the extracted NetWasm kit directory}" && pwd -P)
# Keep the MSBuild project graph on one physical path, including macOS /var aliases.
cd -P "$(dirname "$0")"
out="${2:-$PWD/artifacts/reference}"
[[ "$out" == /* && ! -e "$out" ]] || { echo "Use a new absolute output directory" >&2; exit 1; }
dnet=0.1.0-preview.1.local.hae34310915
test -s "$kit/packages/InteractiveAssistance.FunctionalMap.Contracts.0.1.0-preview.3.nupkg"
test -s "$kit/packages/Dnet.NetWasm.$dnet.nupkg" || { echo "Run bash get-controls.sh in the kit first" >&2; exit 1; }
props=(-c Release -m:1 "-p:RestoreConfigFile=$kit/NuGet.config" -p:AssistanceVersion=0.1.0-preview.3 "-p:DnetNetWasmVersion=$dnet")
dotnet publish Reference "${props[@]}" -o "$out"
test -s "$out/InteractiveAssistance.Host.dll" || { echo "Missing SDK runtime in $out" >&2; exit 1; }
dotnet publish Client "${props[@]}" -o "$out/wwwroot/live"
page="$out/wwwroot/live/index.html"
sed -E 's#(href|src)="/#\1="/live/#g' "$page" > "$page.tmp"
mv "$page.tmp" "$page"
cp LICENSE.txt NOTICE LICENSES/{NetWasm,NwUi}.txt "$out/wwwroot/live/notices/"
echo "Reference host ready in $out"
