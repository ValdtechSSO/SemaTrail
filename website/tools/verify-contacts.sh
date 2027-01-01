#!/usr/bin/env bash
# Exercise the published instructions in isolation. No microphone or paid provider.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
pid=
stop() {
  if [[ -n "$pid" ]]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" || true
    pid=
  fi
}
trap 'stop; rm -rf -- "$work"' EXIT
start() {
  local url=$1 directory=$2 assembly=$3
  (cd "$directory" && export ASPNETCORE_URLS="$url" && exec dotnet "$assembly") > "$work/server.log" 2>&1 &
  pid=$!
  for _ in {1..100}; do
    kill -0 "$pid" 2>/dev/null || break
    if curl -fs "$url/live/?lang=en" -o /dev/null; then return; fi
    sleep .2
  done
  cat "$work/server.log"
  exit 1
}
kit_url='https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/releases/download/v0.1.0-preview.4/SemaTrail.NetWasm-0.1.0-preview.4.zip'
studio_url='https://github.com/ValdtechSSO/SemaTrail.Studio/releases/download/v0.1.0-preview.1/SemaTrail.Studio-portable-0.1.0-preview.1.zip'
for guide in Guides/Implementations.{en,es}.md contacts/README{,.es}.md; do
  grep -Fq "$kit_url" "$guide"
  grep -Fq "$studio_url" "$guide"
  sed -n '/^curl -fL /,/^ASPNETCORE_URLS=/p' "$guide" > "$work/steps"
  test -s "$work/steps"
  if [[ -f "$work/tutorial" ]]; then cmp "$work/steps" "$work/tutorial"; fi
  cp "$work/steps" "$work/tutorial"
done
(
  cd "$work"
  curl -fsSL --retry 2 "$kit_url" -o kit.zip
  echo '721f7fee4889cace69ac16944f5695537c12ae41eff04888b6133446e3e1f289  kit.zip' | shasum -a 256 -c -
  unzip -q kit.zip -d kit
  (cd kit && shasum -a 256 -c SHA256SUMS && bash get-controls.sh)
  curl -fsSL --retry 2 "$studio_url" -o studio.zip
  echo 'cf51d5b0e17e702436f3fc69ad3d9bedcc944b4da61f93dfe83bb836c32b27a4  studio.zip' | shasum -a 256 -c -
  unzip -q studio.zip -d studio
)
bash build-contacts.sh "$work/kit"
grep -q 'InteractiveAssistance.Host/0.1.0-preview.4' out/site/Server.deps.json
grep -q 'Dnet.NetWasm.Assistance/0.1.0-preview.4' contacts/Client/obj/project.assets.json
origin=http://127.0.0.1:58487
start "$origin" out/site Server.dll
node tools/check.mjs "$origin"
node tools/contacts.cjs "$origin"
(
  cd "$work"
  for file in SemaTrail.Contacts.zip SemaTrail.Contacts.zip.sha256 contacts.json; do
    curl -fsS "$origin/downloads/$file" -o "$file"
  done
  shasum -a 256 -c SemaTrail.Contacts.zip.sha256
  unzip -q SemaTrail.Contacts.zip -d example
  cd example
  shasum -a 256 -c SHA256SUMS
  cmp StudioBridge/projects/contacts.json ../contacts.json
  bash build-reference.sh "$work/kit"
)
stop
ref="$work/example/artifacts/reference"
test -s "$ref/InteractiveAssistance.Host.dll" || { ls -l "$ref"; exit 1; }
start http://127.0.0.1:5469 "$ref" Reference.dll
node tools/contacts.cjs http://127.0.0.1:5469 --standalone
stop
(cd "$work/example" && node tests/bridge.cjs "$ref" "$work/studio/SemaTrail.Studio-portable-0.1.0-preview.1")
