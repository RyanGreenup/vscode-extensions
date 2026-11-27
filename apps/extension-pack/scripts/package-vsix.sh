#!/usr/bin/env bash
# Package one extension directory as a .vsix.
#
# Usage: package-vsix.sh <extension dir> <out.vsix>
#
# vsce cannot parse the pnpm "catalog:" and "workspace:" specs, so this
# packages a copy without dependency fields. Every extension here bundles its
# code into dist/, so the .vsix needs no node_modules.
set -euo pipefail
dir=$1
out=$2
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
tar -C "$dir" --exclude=node_modules -cf - . | tar -C "$stage" -xf -
jq 'del(.dependencies, .devDependencies)' "$dir/package.json" >"$stage/package.json"
cd "$stage"
pnpm dlx @vscode/vsce package --no-dependencies --allow-missing-repository --skip-license -o "$out"
