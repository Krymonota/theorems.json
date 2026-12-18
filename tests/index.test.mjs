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
  for (const change of [{ scope: " " }, { conclusion: undefined }, { unsupported: true }]) {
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

test("the legacy format still requires the proof idea and rejects new fields", () => {
  const data = readIndex("examples/minimal/theorems.json");
  const original = data.results[0];
  for (const version of ["0.1.0", "0.2.0", "1.0.0"]) {
    assert.equal(parseIndex(JSON.stringify({ ...data, version })).version, version);
  }
  data.version = "0.1.0";
  for (const change of [{ idea: undefined }, { cases: readIndex(sample).results[0].cases }]) {
    assert.throws(() => parseIndex(JSON.stringify({
      ...data, results: [{ ...original, ...change }]
    })), { code: "schema" });
  }
});

test("case annotations require an explanation and a single verdict per scenario", () => {
  const data = readIndex(sample);
  const entry = data.results[0];
  const item = entry.cases[0];
  for (const change of [{ given: " " }, { reason: undefined }, { verdict: "maybe" }]) {
    entry.cases = [{ ...item, ...change }];
    assert.throws(() => parseIndex(JSON.stringify(data)), { code: "schema" });
  }
  entry.cases = [item, { ...item, verdict: "refuted" }];
  assert.throws(() => parseIndex(JSON.stringify(data)), { code: "duplicate_case" });
});

test("the buoy cases separate equal, unequal and unknown counts", () => {
  const [yes, no, unknown] = readIndex(sample).results[0].cases;
  const pooled = (a, b) => (10 * a + 20 * b) / (a + b);
  assert.equal(yes.claim, no.claim);
  assert.equal(no.claim, unknown.claim);
  assert.equal(pooled(10, 10), 15);
  assert.equal(pooled(10, 30), 17.5);
  assert.deepEqual([yes.verdict, no.verdict, unknown.verdict], ["supported", "refuted", "undetermined"]);
  assert.match(unknown.reason, /15 °C.*17\.5 °C/);
});
