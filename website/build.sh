#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
rm -rf -- out/web out/site
dotnet publish Client -c Release -o "$PWD/out/web"
dotnet publish Server -c Release -p:UseAppHost=false -p:DebugType=None -o "$PWD/out/site"
mkdir -p out/site/wwwroot
cp -R www/. out/site/wwwroot/
cp -R out/web/browser out/site/wwwroot/
cp -R Reference Guides out/site/
cp -R Reference/schemas out/site/wwwroot/
cp LICENSE.txt out/site/wwwroot/
cp -R LICENSES out/site/wwwroot/
cp THIRD_PARTY.md out/site/wwwroot/THIRD_PARTY.txt
