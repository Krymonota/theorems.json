import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { renderGuide } from "../dist/index.js";

const cliPath = fileURLToPath(new URL("../dist/cli.js", import.meta.url));
const example = fileURLToPath(new URL("../examples/averages/", import.meta.url));
const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), "theorems-test-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const workspace = join(temp, "workspace");
  const source = join(workspace, "paper", "averages.tex");
  mkdirSync(join(workspace, "paper"), { recursive: true });
  copyFileSync(join(example, "paper", "averages.tex"), source);
  const index = JSON.parse(readFileSync(join(example, "theorems.json"), "utf8"));
  index.results[0].source.file = "paper/averages.tex";
  const indexPath = join(workspace, "theorems.json");
  const guidePath = join(workspace, "THEOREMS.md");
  writeFileSync(indexPath, JSON.stringify(index));
  writeFileSync(guidePath, renderGuide(index));
  return { temp, workspace, source, index, indexPath, guidePath };
}

function invoke(entry, args, cwd, env = process.env) {
  const result = spawnSync(process.execPath, [entry, ...args], {
    cwd,
    env,
    encoding: "utf8",
    timeout: 10_000,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}

function cli(workspace, ...args) {
  return invoke(cliPath, args, workspace);
}

function assertSuccess(result) {
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.equal(result.stderr, "");
}

function assertFailure(result, code) {
  assert.equal(result.status, code, result.stderr || result.stdout);
  assert.equal(result.stdout, "");
}

function assertJsonError(result, status, code) {
  assertFailure(result, status);
  const parsed = JSON.parse(result.stderr);
  assert.equal(parsed.error.code, code);
  assert.equal(typeof parsed.error.message, "string");
  assert.ok(parsed.error.message.length > 0);
}

test("list shows questions and source references, and a query may return zero results", (t) => {
  const { workspace, index } = fixture(t);
  const [entry] = index.results;
  const listed = cli(workspace, "list", "--json");
  assertSuccess(listed);
  assert.deepEqual(JSON.parse(listed.stdout), [{
    id: entry.id,
    title: entry.title,
    question: entry.question,
    source: { file: entry.source.file, label: entry.source.label },
  }]);

  const plain = cli(workspace, "list");
  assertSuccess(plain);
  assert.match(plain.stdout, /pooled-mean/);
  assert.ok(plain.stdout.includes(entry.question));

  const matches = cli(workspace, "list", "--query", "POOLED READINGS", "--json");
  assertSuccess(matches);
  assert.deepEqual(JSON.parse(matches.stdout), JSON.parse(listed.stdout));

  const empty = cli(workspace, "list", "--query", "pooled nonexistentword", "--json");
  assertSuccess(empty);
  assert.deepEqual(JSON.parse(empty.stdout), []);
});

test("show and extract include the original source without changing the index", (t) => {
  const { workspace, indexPath, index } = fixture(t);
  const initial = readFileSync(indexPath, "utf8");
  const [entry] = index.results;
  const shown = cli(workspace, "show", entry.id, "--json");
  assertSuccess(shown);
  assert.deepEqual(JSON.parse(shown.stdout), {
    document: index.document,
    verification: index.verification,
    result: entry,
  });

  const text = cli(workspace, "show", entry.id);
  assertSuccess(text);
  assert.ok(text.stdout.includes(entry.source.tex));
  assert.ok(text.stdout.includes(entry.scope));
  assert.ok(text.stdout.includes(index.document.revision));

  const extracted = cli(workspace, "extract", entry.source.file, entry.source.label, "--json");
  assertSuccess(extracted);
  assert.deepEqual(JSON.parse(extracted.stdout), entry.source);
  const tex = cli(workspace, "extract", entry.source.file, entry.source.label);
  assertSuccess(tex);
  assert.equal(tex.stdout.trimEnd(), entry.source.tex);
  assert.equal(readFileSync(indexPath, "utf8"), initial);
});

test("render, schema, version and help expose the built package", (t) => {
  const { workspace, index } = fixture(t);
  const rendered = cli(workspace, "render");
  assertSuccess(rendered);
  assert.equal(rendered.stdout, renderGuide(index));
  const schema = cli(workspace, "schema");
  assertSuccess(schema);
  const schemaPath = new URL("../schema/theorems.schema.json", import.meta.url);
  assert.deepEqual(JSON.parse(schema.stdout), JSON.parse(readFileSync(schemaPath, "utf8")));
  const version = cli(workspace, "--version");
  assertSuccess(version);
  assert.equal(version.stdout.trim(), manifest.version);
  const help = cli(workspace, "--help");
  assertSuccess(help);
  for (const command of ["list", "show", "extract", "render", "check", "schema"]) {
    assert.ok(help.stdout.includes(command));
  }
});

test("check verifies coverage and the generated guide, while index-only skips source reads", (t) => {
  const { workspace, source, guidePath, indexPath, index } = fixture(t);
  const checked = cli(workspace, "check", "--complete", "--guide", "THEOREMS.md", "--json");
  assertSuccess(checked);
  assert.deepEqual(JSON.parse(checked.stdout), {
    ok: true, results: 1, sources: true, complete: true, guide: "THEOREMS.md",
  });
  const explicitRoot = cli(workspace, "check", "--index", indexPath, "--root", workspace);
  assertSuccess(explicitRoot);

  const fullSource = readFileSync(source, "utf8");
  writeFileSync(source, fullSource.replace("nonempty", "empty"));
  assertJsonError(cli(workspace, "check", "--json"), 1, "stale_source");
  writeFileSync(source, fullSource);
  const additional = "\n\\begin{theorem}\\label{second-theorem}\nA second claim.\n\\end{theorem}\n";
  writeFileSync(source, fullSource + additional);
  assertJsonError(cli(workspace, "check", "--complete", "--json"), 1, "unlisted");
  assertSuccess(cli(workspace, "check"));
  writeFileSync(source, fullSource);

  writeFileSync(guidePath, "Outdated guide");
  assertJsonError(cli(workspace, "check", "--guide", "THEOREMS.md", "--json"), 1, "stale_guide");
  writeFileSync(guidePath, renderGuide(index));

  rmSync(source);
  const indexOnly = cli(workspace, "check", "--index-only", "--json");
  assertSuccess(indexOnly);
  assert.deepEqual(JSON.parse(indexOnly.stdout), {
    ok: true, results: 1, sources: false, complete: false, guide: null,
  });
  assertJsonError(cli(workspace, "check", "--index-only", "--complete", "--json"), 2, "options");
});

test("CLI failures have stable exit statuses and keep JSON errors off stdout", (t) => {
  const { workspace, indexPath } = fixture(t);
  assertJsonError(cli(workspace, "show", "not-a-result", "--json"), 1, "not_found");
  assertJsonError(cli(workspace, "show", "--json"), 2, "usage");
  assertJsonError(cli(workspace, "list", "--complete", "--json"), 2, "usage");
  assertJsonError(cli(workspace, "list", "--unknown", "--json"), 2, "usage");
  assertJsonError(cli(workspace, "extract", "../outside.tex", "pooled-mean", "--json"), 1, "source");
  assertFailure(cli(workspace, "show", "not-a-result"), 1);
  writeFileSync(indexPath, '{"title":"broken",');
  assertJsonError(cli(workspace, "list", "--json"), 1, "json");
});

test("extract distinguishes TeX commands from escaped backslashes and comments", (t) => {
  const { workspace, source } = fixture(t);
  const slash = "\\";
  const opening = slash + "begin{theorem}";
  const closing = slash + "end{theorem}";
  const labelled = opening + slash + "label{real}";
  const body = [
    "% " + opening + slash + "label{commented}",
    slash.repeat(2) + "begin{theorem}",
    labelled,
    slash.repeat(2) + "label{escaped}",
    "% " + slash + "label{also-commented}",
    slash.repeat(3) + "label{after-line-break}",
    closing,
  ];
  writeFileSync(source, body.join("\n"));
  const file = "paper/averages.tex";
  for (const label of ["real", "after-line-break"]) {
    const extracted = cli(workspace, "extract", file, label, "--json");
    assertSuccess(extracted);
    assert.equal(JSON.parse(extracted.stdout).tex, body.slice(2).join("\n"));
  }
  for (const label of ["commented", "escaped", "also-commented"]) {
    assertJsonError(cli(workspace, "extract", file, label, "--json"), 1, "label");
  }
  writeFileSync(source, body.join("\n") + "\n" + labelled + closing);
  assertJsonError(cli(workspace, "extract", file, "real", "--json"), 1, "label");
});

test("index-only still enforces the schema and rejects ambiguous JSON keys", (t) => {
  const { workspace, indexPath, index } = fixture(t);
  writeFileSync(indexPath, JSON.stringify({ ...index, results: [] }));
  assertJsonError(cli(workspace, "check", "--index-only", "--json"), 1, "schema");
  writeFileSync(indexPath, JSON.stringify(index).replace('"title":', '"title":"Other title","title":'));
  assertJsonError(cli(workspace, "check", "--index-only", "--json"), 1, "duplicate_key");
});
