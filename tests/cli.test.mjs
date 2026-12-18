import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { renderGuide } from "../dist/index.js";

const cliPath = fileURLToPath(new URL("../dist/cli.js", import.meta.url));
const actionPath = fileURLToPath(new URL("../dist/action.js", import.meta.url));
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

function action(workspace, overrides = {}) {
  const env = {
    ...process.env,
    GITHUB_WORKSPACE: workspace,
    INPUT_INDEX: "theorems.json",
    INPUT_ROOT: ".",
    INPUT_GUIDE: "THEOREMS.md",
    INPUT_COMPLETE: "true",
    INPUT_INDEX_ONLY: "false",
    ...overrides,
  };
  return invoke(actionPath, [], workspace, env);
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

test("list locates statements across papers without mixing up repeated IDs", (t) => {
  const { workspace, source, index } = fixture(t);
  const other = join(workspace, "second paper");
  mkdirSync(join(other, "paper"), { recursive: true });
  const secondFile = join(other, "paper", "averages.tex");
  const text = readFileSync(source, "utf8");
  writeFileSync(secondFile, "% header\r\n" + text.replaceAll("\n", "\r\n"));
  const otherIndex = structuredClone(index);
  otherIndex.document.revision = "a".repeat(40);
  writeFileSync(join(other, "theorems.json"), JSON.stringify(otherIndex));
  const paths = ["theorems.json", "second paper/theorems.json"];
  const result = cli(workspace, "list", ...paths, "--locate", "--query", "pooled mean", "--json");
  assertSuccess(result);
  const hits = JSON.parse(result.stdout);
  assert.deepEqual(hits.map(item => item.index), paths);
  assert.deepEqual(hits.map(item => item.document), [index.document, otherIndex.document]);
  assert.equal(hits[0].id, hits[1].id);
  assert.equal(hits[1].source.line, hits[0].source.line + 1);
  for (const [i, file] of [source, secondFile].entries()) {
    const { line, endLine } = hits[i].source;
    const lines = readFileSync(file, "utf8").split(/\r?\n/);
    assert.equal(lines.slice(line - 1, endLine).join("\n"), index.results[0].source.tex);
  }
  const plain = cli(workspace, "list", ...paths, "--locate");
  assertSuccess(plain);
  assert.match(plain.stdout, /second paper[\\/]paper[\\/]averages\.tex:\d+-\d+#pooled-mean/);

  writeFileSync(secondFile, text.replace("nonempty", "empty"));
  assertJsonError(cli(workspace, "list", ...paths, "--locate", "--json"), 1, "stale_source");
  assertSuccess(cli(workspace, "list", ...paths));
  assertJsonError(cli(workspace, "list", ...paths, "--index", paths[0], "--json"), 2, "usage");
  assertJsonError(cli(workspace, "list", "--root", ".", "--json"), 2, "usage");
  assertJsonError(cli(workspace, "list", ...paths, "missing.json", "--json"), 1, "input");
});

test("show and extract include the original source without changing the index", (t) => {
  const { workspace, indexPath, index } = fixture(t);
  const initial = readFileSync(indexPath, "utf8");
  const [entry] = index.results;
  const shown = cli(workspace, "show", entry.id, "--json");
  assertSuccess(shown);
  assert.deepEqual(JSON.parse(shown.stdout), {
    paper: index.title,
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

test("Action checks the workspace and reports failures as GitHub annotations", (t) => {
  const { workspace, source, guidePath } = fixture(t);
  const good = action(workspace);
  assertSuccess(good);
  assert.match(good.stdout, /Checked 1 theorem/);
  const previous = readFileSync(source, "utf8");
  writeFileSync(source, previous.replace("nonempty", "empty"));
  let bad = action(workspace);
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /^::error::/);
  assert.match(bad.stdout, /review the changed theorem/);
  writeFileSync(source, previous);
  writeFileSync(guidePath, "Outdated guide");
  bad = action(workspace);
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /::error::.*out of date/);
  assert.equal(action(workspace, { INPUT_COMPLETE: "invalid" }).status, 1);
});

test("missing inputs point readers to the file or command they need", t => {
  const { workspace, indexPath, guidePath, source } = fixture(t);
  rmSync(guidePath);
  assert.match(action(workspace).stdout, /No guide at THEOREMS.md.*theorems render/);
  assertSuccess(cli(workspace, "check"));
  rmSync(source);
  assert.match(cli(workspace, "check").stderr, /averages\.tex.*source root/);
  rmSync(indexPath);
  assert.match(cli(workspace, "list").stderr, /No index at theorems\.json.*--index/);
  assert.match(action(workspace).stdout, /No index at theorems\.json.*index input/);
});

test("Action rejects external paths and symlinks for index, source, root and guide", (t) => {
  const { temp, workspace, source, indexPath, guidePath } = fixture(t);
  const outsideIndex = join(temp, "external.json");
  const outsideGuide = join(temp, "external.md");
  const outsideTex = join(temp, "external.tex");
  copyFileSync(indexPath, outsideIndex);
  copyFileSync(guidePath, outsideGuide);
  copyFileSync(source, outsideTex);

  for (const input of [
    { INPUT_INDEX: "../external.json" },
    { INPUT_INDEX: outsideIndex },
    { INPUT_ROOT: ".." },
    { INPUT_ROOT: temp },
    { INPUT_GUIDE: "../external.md" },
    { INPUT_GUIDE: outsideGuide },
  ]) {
    const rejected = action(workspace, input);
    assert.equal(rejected.status, 1);
    assert.match(rejected.stdout, /::error::.*outside the repository/);
  }

  symlinkSync(outsideIndex, join(workspace, "linked.json"), "file");
  symlinkSync(outsideGuide, join(workspace, "linked.md"), "file");
  symlinkSync(temp, join(workspace, "linked-root"), "dir");
  for (const input of [
    { INPUT_INDEX: "linked.json" },
    { INPUT_ROOT: "linked-root" },
    { INPUT_GUIDE: "linked.md" },
  ]) {
    const rejected = action(workspace, input);
    assert.equal(rejected.status, 1);
    assert.match(rejected.stdout, /::error::.*Symbolic link/);
  }

  rmSync(source);
  symlinkSync(outsideTex, source, "file");
  const rejected = action(workspace);
  assert.equal(rejected.status, 1);
  assert.match(rejected.stdout, /::error::.*Symbolic link/);
});

test("Action treats shell and workflow command syntax in an input path as data", (t) => {
  const { workspace } = fixture(t);
  const shellText = "$(touch injected)";
  const injection = action(workspace, {
    INPUT_INDEX: shellText + "%\n::warning::Injected\r\n::add-mask::secret",
  });
  assert.equal(injection.status, 1);
  assert.equal(existsSync(join(workspace, "injected")), false);
  const lines = injection.stdout.trimEnd().split(/\r?\n/);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^::error::/);
  assert.ok(lines[0].includes("%25%0A::warning::Injected%0D%0A::add-mask::secret"));
  assert.equal(injection.stderr, "");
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

test("a label on a nested equation cannot stand in for the theorem label", (t) => {
  const { workspace, source, index, indexPath } = fixture(t);
  const entry = index.results[0].source;
  entry.tex = String.raw`\begin{theorem}[A bound]\label{th:bound}
For real $x$ we have
\begin{equation}\label{eq:bound}
  \begin{aligned}
  x^2 &\ge 0.
  \end{aligned}
\end{equation}
% \end{theorem}
\end{theorem}`;
  entry.label = "th:bound";
  writeFileSync(source, entry.tex);
  writeFileSync(indexPath, JSON.stringify(index));
  assertSuccess(cli(workspace, "check", "--complete"));
  assertJsonError(cli(workspace, "extract", entry.file, "eq:bound", "--json"), 1, "label");

  entry.label = "eq:bound";
  writeFileSync(indexPath, JSON.stringify(index));
  assertJsonError(cli(workspace, "check", "--complete", "--json"), 1, "label");
  assert.equal(action(workspace, { INPUT_GUIDE: "" }).status, 1);
  writeFileSync(source, entry.tex.replace("\\end{equation}", "\\end{figure}"));
  assertJsonError(cli(workspace, "check", "--json"), 1, "tex");

  const display = String.raw`\begin {theorem}\label {th:direct}
\[ x^2 \ge 0 \tag{1}\label{eq:display} \]
\end {theorem}`;
  writeFileSync(source, display);
  assertSuccess(cli(workspace, "extract", entry.file, "th:direct"));
  assertJsonError(cli(workspace, "extract", entry.file, "eq:display", "--json"), 1, "label");
  writeFileSync(source, display.replace("eq:display", "th:direct"));
  assertJsonError(cli(workspace, "extract", entry.file, "th:direct", "--json"), 1, "label");
});

test("blind exercises reveal only facts and claims, never the answer key", t => {
  const { workspace, index, indexPath } = fixture(t);
  const item = index.results[0];
  const blind = cli(workspace, "cases", item.id, "--questions-only", "--json");
  assertSuccess(blind);
  assert.deepEqual(JSON.parse(blind.stdout), item.cases.map(({ given, claim }) => ({ given, claim })));
  const text = cli(workspace, "cases", item.id, "--questions-only");
  assertSuccess(text);
  for (const { given, claim, verdict, reason } of item.cases) {
    assert.ok(text.stdout.includes(given));
    assert.ok(text.stdout.includes(claim));
    assert.ok(!text.stdout.includes(verdict));
    assert.ok(!text.stdout.includes(reason));
  }
  const key = cli(workspace, "cases", item.id, "--json");
  assertSuccess(key);
  assert.deepEqual(JSON.parse(key.stdout), item.cases);
  const guide = renderGuide(index);
  assert.equal(guide.match(/<summary>Show the answer<\/summary>/g).length, item.cases.length);
  assertJsonError(cli(workspace, "show", item.id, "--questions-only", "--json"), 2, "usage");
  assertJsonError(cli(workspace, "cases", "missing", "--json"), 1, "not_found");
  delete item.cases;
  writeFileSync(indexPath, JSON.stringify(index));
  assert.deepEqual(JSON.parse(cli(workspace, "cases", item.id, "--json").stdout), []);
});

test("the Action checks reading references only on explicit request", t => {
  const { workspace, index, indexPath, guidePath } = fixture(t);
  index.results[0].source = { locator: "Theorem 1", page: 1 };
  writeFileSync(indexPath, JSON.stringify(index));
  writeFileSync(guidePath, renderGuide(index));
  const options = { INPUT_INDEX_ONLY: "true", INPUT_COMPLETE: "false" };
  assert.equal(action(workspace, { INPUT_COMPLETE: "false" }).status, 1);
  const result = action(workspace, options);
  assertSuccess(result);
  assert.match(result.stdout, /No source text was checked/);
  assert.equal(action(workspace, { INPUT_INDEX_ONLY: "true" }).status, 1);
  assert.equal(action(workspace, { INPUT_INDEX_ONLY: "yes" }).status, 1);
  assert.equal(action(workspace, { ...options, INPUT_GUIDE: "../outside" }).status, 1);
  writeFileSync(guidePath, "An old guide");
  assert.equal(action(workspace, options).status, 1);
});
