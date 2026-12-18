import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { checkIndex, parseIndex, readIndex, renderGuide, search } from "../dist/index.js";

const sample = "examples/averages/theorems.json";
const read = file => readFileSync(file, "utf8");

for (const dir of readdirSync("examples", { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const path = "examples/" + dir.name;
  test(`${dir.name} has a valid index and reproducible guide`, () => {
    const file = path + "/theorems.json";
    const index = readIndex(file);
    checkIndex({ index: file, root: "." });
    assert.equal(read(path + "/README.md"), renderGuide(index, "../../"));
  });
}

test("a guide with several results links each question to its answer", () => {
  const index = readIndex(sample);
  index.results.push(readIndex("examples/minimal/theorems.json").results[0]);
  const guide = renderGuide(index);
  for (const result of index.results) {
    assert.ok(guide.includes(`[${result.question}](#result-${result.id})`));
    assert.ok(guide.includes(`<a name="result-${result.id}"></a>\n\n## ${result.title}`));
  }
});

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
