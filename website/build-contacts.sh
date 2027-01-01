#!/usr/bin/env bash
# Build the same client as the standalone example and the combined website.
set -euo pipefail
kit=$(cd "${1:?Pass the extracted SDK kit with controls}" && pwd -P)
assets=${2:-}
if [[ -n "$assets" ]]; then assets=$(cd "$assets" && pwd -P); fi
# Keep the MSBuild project graph on one physical path, including macOS /var aliases.
cd -P "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
bash contacts/build-reference.sh "$kit" "$work/reference"
client="$work/reference/wwwroot/live"
if [[ -n "$assets" ]]; then
  mkdir "$client/tinyasr"
  cp voice/{tinyasr.mjs,tinyasr-worker.mjs,TinyASR.txt,Silero-VAD.txt} "$client/tinyasr/"
  cp "$assets"/{tinyasr.wasm,silero_vad.onnx.gz,en-es-it-pt.tzf.gz,en-ru-uk.tzf.gz} "$client/tinyasr/"
  (cd "$client/tinyasr" && shasum -a 256 -c - <<'HASHES'
feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7  tinyasr.wasm
4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13  silero_vad.onnx.gz
7f2dcfcf16abd076769291aff538afa48ae08697c1ec69b90c7b9896f28b2e20  en-es-it-pt.tzf.gz
5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53  en-ru-uk.tzf.gz
HASHES
  )
else
  sed 's/<html /<html data-text-only /' "$client/index.html" > "$client/index.tmp"
  mv "$client/index.tmp" "$client/index.html"
fi
RestoreConfigFile="$kit/NuGet.config" AssistanceVersion=0.1.0-preview.3 \
  SEMATRAIL_LIVE_PROJECT="$PWD/contacts/Public/LiveDemo.csproj" bash build.sh
test -s out/site/LiveDemo.dll
test -s "$client/browser/Live.wasm"
cp -R "$client" out/site/wwwroot/live
cp contacts/NOTICE out/site/wwwroot/live/NOTICE.txt
cp contacts/LICENSE.txt out/site/wwwroot/live/LICENSE.txt
cp contacts/THIRD_PARTY.md out/site/wwwroot/live/THIRD_PARTY.txt
