#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
project=bindings/dotnet/ContractTests
dotnet run --project "$project" -c Release
for mode in Trimmed Aot; do
    dotnet publish "$project" -c Release -p:Publish"$mode"=true --self-contained -o "artifacts/$mode" -v quiet
    "artifacts/$mode/ContractTests"
done
dotnet pack bindings/dotnet/SemaTrail.Contracts -c Release -o artifacts/feed
