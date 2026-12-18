import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { parseIndex, readIndex, renderGuide, search } from "../dist/index.js";

const cli = fileURLToPath(new URL("../dist/cli.js", import.meta.url));
const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const sample = readme.split("```json\n")[1].split("\n```")[0];

function setup(t, index) {
  const dir = mkdtempSync(join(tmpdir(), "theorems-reader-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "theorems.json"), JSON.stringify(index));
  function run(...args) {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd: dir, encoding: "utf8" });
    assert.ifError(result.error);
    return result;
  }
  return { dir, run };
}

test("the README is a usable index in an otherwise empty directory", t => {
  const index = parseIndex(sample);
  const { dir, run } = setup(t, index);
  const summary = run("show", "pooled-mean");
  assert.equal(summary.status, 0);
  assert.match(summary.stdout, /Theorem 1, PDF page 1/);
  assert.doesNotMatch(summary.stdout, /undefined|Verification:|Proof idea:/);
  const selected = JSON.parse(run("list", "--query", "average", "--json").stdout);
  assert.deepEqual(selected[0].source, index.results[0].source);
  const shown = JSON.parse(run("show", "pooled-mean", "--json").stdout);
  assert.equal(shown.paper, index.title);
  assert.equal(shown.result.id, selected[0].id);
  const guide = run("render").stdout;
  assert.doesNotMatch(guide, /undefined|What was checked|Proof idea/);
  assert.match(guide, /Theorem 1, PDF page 1/);
  writeFileSync(join(dir, "THEOREMS.md"), guide);
  const ok = run("check", "--index-only", "--guide", "THEOREMS.md", "--json");
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(JSON.parse(ok.stdout).sources, false);
  for (const args of [["check"], ["check", "--complete"], ["list", "--locate"]]) {
    const failure = run(...args, "--json");
    assert.equal(failure.status, 1);
    assert.equal(failure.stdout, "");
    assert.equal(JSON.parse(failure.stderr).error.code, "reference_only");
  }
  writeFileSync(join(dir, "THEOREMS.md"), "Out of date");
  assert.equal(run("check", "--index-only", "--guide", "THEOREMS.md").status, 1);
});

test("a paper link or local PDF can be cited without opening it", () => {
  const data = parseIndex(sample);
  for (const [doc, expected] of [
    [{ url: "https://example.org/papers/1" }, "[Read the paper](<https://example.org/papers/1>)"],
    [{ file: "drafts/first draft (2).pdf" }, "[Read the paper](drafts/first%20draft%20%282%29.pdf)"],
  ]) {
    const index = parseIndex(JSON.stringify({ ...data, document: doc }));
    assert.ok(renderGuide(index).includes(expected));
    assert.equal(search(index, "Theorem 1").length, 1);
  }
  for (const doc of [{ file: "../paper.pdf" }, { file: "/etc/test.pdf" }, { url: "file:///test.pdf" },
    { url: "https://" }, { repository: "https://example.org/project" }]) {
    assert.throws(() => parseIndex(JSON.stringify({ ...data, document: doc })), { code: "schema" });
  }
});

test("a reference cannot masquerade as an excerpt or a versioned source", () => {
  const data = parseIndex(sample);
  const entry = data.results[0];
  for (const source of [{}, { locator: " " }, { locator: "Lemma 3", page: 0 },
    { locator: "Lemma 3", page: 1.5 }, { locator: "Lemma 3", tex: "text" }]) {
    assert.throws(() => parseIndex(JSON.stringify({ ...data, results: [{ ...entry, source }] })), { code: "schema" });
  }
  for (const key of ["id", "question", "assumptions", "conclusion", "source"]) {
    assert.throws(() => parseIndex(JSON.stringify({ ...data, results: [{ ...entry, [key]: undefined }] })), { code: "schema" });
  }
  assert.throws(() => parseIndex(JSON.stringify({ ...data, version: "0.1.0" })), { code: "schema" });
  const second = { ...entry, id: "another" };
  assert.throws(() => parseIndex(JSON.stringify({ ...data, results: [entry, second] })), { code: "duplicate_source" });
});

test("a mixed index checks structure without pretending that all excerpts match", t => {
  const data = parseIndex(sample);
  const excerpt = readIndex("examples/minimal/theorems.json").results[0];
  excerpt.source.file = "full paper.v2.tex";
  data.results.unshift(excerpt);
  const { dir, run } = setup(t, data);
  writeFileSync(join(dir, excerpt.source.file), excerpt.source.tex);
  assert.equal(run("check", "--index-only").status, 0);
  assert.equal(run("check").status, 1);
  assert.equal(run("list", "--locate", "--query", excerpt.id).status, 0);
  assert.equal(run("extract", excerpt.source.file, excerpt.source.label).status, 0);
  assert.match(run("render").stdout, /full%20paper\.v2\.tex/);
  assert.equal(run("list", "--locate").stdout, "");
});

test("a standalone TeX file needs neither Git metadata nor a prescribed folder", t => {
  const data = parseIndex(sample);
  data.results[0].source = readIndex("examples/averages/theorems.json").results[0].source;
  data.results[0].source.file = "notes.tex";
  const { dir, run } = setup(t, data);
  writeFileSync(join(dir, "notes.tex"), data.results[0].source.tex);
  assert.equal(run("check").status, 0);
  assert.equal(run("list", "--locate").status, 0);
  writeFileSync(join(dir, "notes.tex"), data.results[0].source.tex.replace("nonempty", "empty"));
  assert.equal(run("check").status, 1);
});
