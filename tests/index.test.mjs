import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { checkIndex, parseIndex, readIndex, renderGuide, search } from "../dist/index.js";

const sample = "examples/averages/theorems.json";
const project = readIndex(sample).document.repository;
const read = file => readFileSync(file, "utf8");

for (const dir of readdirSync("examples", { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const path = "examples/" + dir.name;
  test(`${dir.name} has a valid index and reproducible guide`, () => {
    const file = path + "/theorems.json";
    const index = readIndex(file);
    const { repository, revision } = index.document;
    const local = repository === project;
    if (local) checkIndex({ index: file, root: "." });
    const base = local ? "../../" : `${repository}/blob/${revision}/`;
    const footer = local ? "" :
      `\n[Source paper](${base}paper.pdf) by Niklas Friedrich Gerstner, CC BY 4.0.\n`;
    const guide = renderGuide(index, base);
    assert.equal(read(path + "/README.md"), guide + footer);
    if (index.results.length > 1) {
      for (const result of index.results) {
        assert.ok(guide.includes(`(#result-${result.id})`));
        assert.ok(guide.includes(`<a name="result-${result.id}"></a>`));
      }
    }
  });
}

test("duplicate IDs and duplicate source locations are independent errors", () => {
  const data = readIndex(sample);
  const original = data.results[0];
  const duplicate = structuredClone(original);
  data.results.push(duplicate);
  duplicate.source.label = "another";
  assert.throws(() => parseIndex(JSON.stringify(data)), { code: "duplicate_id" });
  duplicate.id = "another";
  duplicate.source.label = original.source.label;
  assert.throws(() => parseIndex(JSON.stringify(data)), { code: "duplicate_source" });
});

test("schema rejects incomplete entries, extra fields and nonportable paths", () => {
  const data = readIndex(sample);
  const entry = data.results[0];
  for (const change of [{ scope: " " }, { idea: undefined }, { unsupported: true }]) {
    assert.throws(() => parseIndex(JSON.stringify({
      ...data, results: [{ ...entry, ...change }]
    })), { code: "schema" });
  }
  for (const path of ["../paper.tex", "/paper/a.tex", "paper\\a.tex", "file.ts"]) {
    entry.source.file = path;
    assert.throws(() => parseIndex(JSON.stringify(data)), { code: "schema" });
  }
});

test("a detached index is checked without fetching its schema or source", () => {
  const data = readIndex(sample);
  data.$schema = "https://example.invalid/schema";
  const parsed = parseIndex(JSON.stringify(data));
  assert.equal(search(parsed, "mean BUOY").length, 1);
  assert.throws(() => parseIndex('{"title":"a","\\u0074itle":"b"}'), { code: "duplicate_key" });
  assert.throws(() => parseIndex("{/* comment */}"), { code: "json" });
});
