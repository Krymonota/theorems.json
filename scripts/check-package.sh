#!/usr/bin/env bash
# Build the release files and install the tarball as a consumer would.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir "$work/consumer" "$work/files"

pnpm pack --pack-destination "$work/files"
archives=("$work"/files/*.tgz)
test "${#archives[@]}" -eq 1
archive="${archives[0]}"
test -f "$archive"

# The published package must work without a registry, scripts or a source checkout.
(
  cd "$work/consumer"
  npm install --offline --ignore-scripts --no-audit --no-fund "$archive"
  cli=node_modules/.bin/theorems
  test "$("$cli" --version)" = "$(node -p 'require(process.argv[1]).version' "$root/package.json")"
  "$cli" schema | cmp - "$root/schema/theorems.schema.json"
  "$cli" check --index "$root/examples/minimal/theorems.json" --root "$root"
  node --input-type=module <<'JS'
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkIndex, readIndex, search } from "@krymonota/theorems-json";

const folder = "node_modules/@krymonota/theorems-json";
const manifest = JSON.parse(readFileSync(folder + "/package.json", "utf8"));
assert.equal(manifest.name, "@krymonota/theorems-json");
assert.ok(!manifest.private);
assert.ok(!Object.keys(manifest.dependencies ?? {}).length);
const example = folder + "/examples/averages/theorems.json";
assert.equal(search(readIndex(example), "pooled mean")[0].id, "pooled-mean");
assert.equal(checkIndex({ index: example, root: folder }).sources, true);
JS
)

cp schema/theorems.schema.json "$work/files/"
(
  cd "$work/files"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum *.tgz theorems.schema.json > SHA256SUMS
    sha256sum -c SHA256SUMS
  else
    shasum -a 256 *.tgz theorems.schema.json > SHA256SUMS
    shasum -a 256 -c SHA256SUMS
  fi
)
mkdir -p release
cp "$work/files/"* release/
