#!/usr/bin/env bash
# Build with the released SDK feed. Keep all private packages and settings out of the build.
set -euo pipefail
kit=$(cd "${1:?Pass the extracted NetWasm kit directory}" && pwd -P)
# Keep the MSBuild project graph on one physical path, including macOS /var aliases.
cd -P "$(dirname "$0")"
out="${2:-$PWD/artifacts/reference}"
[[ "$out" == /* && ! -e "$out" ]] || { echo "Use a new absolute output directory" >&2; exit 1; }
dnet=0.1.0-preview.1.local.hae34310915
test -s "$kit/packages/InteractiveAssistance.FunctionalMap.Contracts.0.1.0-preview.4.nupkg"
test -s "$kit/packages/Dnet.NetWasm.$dnet.nupkg" || { echo "Run bash get-controls.sh in the kit first" >&2; exit 1; }
props=(-c Release -m:1 "-p:RestoreConfigFile=$kit/NuGet.config" -p:AssistanceVersion=0.1.0-preview.4 "-p:DnetNetWasmVersion=$dnet")
dotnet publish Reference "${props[@]}" -o "$out"
test -s "$out/InteractiveAssistance.Host.dll" || { echo "Missing SDK runtime in $out" >&2; exit 1; }
dotnet publish Client "${props[@]}" -o "$out/wwwroot/live"
# Fetch the separately licensed theme from the exact Dnet revision used by the kit.
theme="$out/wwwroot/live/modern.css"
curl -fsSL --retry 2 'https://raw.githubusercontent.com/ValdtechSSO/DnetNetWasmUI/9483396307623321fce448f5a088f03ead4e9868/src/Dnet.NetWasm.Themes/styles/theme/modern.css' -o "$theme"
echo "b7d6eefddd4efea55203cb79a5d41ff1e70c97cfc32bce6330c070679899bfd8  $theme" | shasum -a 256 -c -
grid="$out/wwwroot/live/modern-grid.css"
curl -fsSL --retry 2 'https://raw.githubusercontent.com/ValdtechSSO/DnetNetWasmUI/9483396307623321fce448f5a088f03ead4e9868/src/Dnet.NetWasm.Themes/styles/netwasm/modern-grid.css' -o "$grid"
echo "64948820d06a563f7efa0e4dba7c7bce48c6ab6c04bb533d775fcc4d1786e46a  $grid" | shasum -a 256 -c -
page="$out/wwwroot/live/index.html"
sed -E 's#(href|src)="/#\1="/live/#g' "$page" > "$page.tmp"
mv "$page.tmp" "$page"
cp LICENSE.txt NOTICE LICENSES/{NetWasm,NwUi}.txt "$out/wwwroot/live/notices/"
echo "Reference host ready in $out"
