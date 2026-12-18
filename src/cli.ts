#!/usr/bin/env node
import { parseArgs } from "node:util";
import { checkIndex, extract, IndexError, readIndex, renderGuide, schema, search, version } from "./index.js";

const help = `Usage: theorems <command> [options]

Read a paper
  list [--query TEXT]         List questions in paper order. All search terms must match.
  show ID                     Show one result, its limits and the original theorem.

Prepare an index
  extract FILE LABEL          Copy one labelled theorem from a relative TeX path to stdout.
  render                      Print the Markdown guide to stdout.
  schema                      Print the bundled JSON Schema.

Verify an index
  check                       Check the index against local TeX sources.
    --index-only              Skip the source comparison.
    --guide FILE              Also compare a guide relative to the source root.
    --complete                Require every literal theorem in paper/*.tex.

Options
  --index FILE                Index to read (default: theorems.json).
  --root DIR                  Source root for check or extract (index directory or cwd).
  --json                      Structured list, show, extract or check output and errors.
  -h, --help                  Show this help.
  -v, --version               Print the tool version.

Examples
  theorems list --query "average"
  theorems show pooled-mean --json
  theorems extract paper/averages.tex pooled-mean --json
  theorems check --complete --guide THEOREMS.md

Commands never edit a file. Exit codes: 0 success, 1 invalid input or missing result, 2 usage error.`;

const options = {
  index: { type: "string" }, root: { type: "string" }, query: { type: "string" },
  guide: { type: "string" }, complete: { type: "boolean" }, json: { type: "boolean" },
  "index-only": { type: "boolean" },
  help: { type: "boolean", short: "h" }, version: { type: "boolean", short: "v" },
} as const;

const commands: Record<string, [number, string[]]> = {
  list: [0, ["index", "query", "json"]],
  show: [1, ["index", "json"]],
  extract: [2, ["root", "json"]],
  check: [0, ["index", "root", "guide", "complete", "index-only", "json"]],
  render: [0, ["index"]],
  schema: [0, ["json"]],
};

function usage(message: string): never {
  throw new IndexError("usage", message + " See theorems --help.");
}

function print(value: unknown): void {
  console.log(JSON.stringify(value, null, 2));
}

function run(args: string[]) {
  const { values, positionals: [cmd, ...params] } = parseArgs({
    args, options, allowPositionals: true, strict: true
  });
  if (values.help || !args.length) return console.log(help);
  if (values.version) return console.log(version);
  if (!cmd || !Object.hasOwn(commands, cmd)) usage("Expected a command.");
  const [count, allowed] = commands[cmd]!;
  if (params.length !== count) usage(`${cmd} expects ${count} positional argument(s).`);
  for (const [key, value] of Object.entries(values)) {
    if (!allowed.includes(key) || value === "") usage(`Invalid --${key} for ${cmd}.`);
  }
  if (cmd === "schema") return print(schema());
  if (cmd === "extract") {
    const source = extract(params[0]!, params[1]!, values.root);
    return values.json ? print(source) : console.log(source.tex);
  }
  if (cmd === "check") {
    const result = checkIndex({
      index: values.index, root: values.root, guide: values.guide,
      complete: values.complete, indexOnly: values["index-only"]
    });
    if (values.json) return print(result);
    const checks = ["index", result.sources && "TeX", result.complete && "coverage", result.guide];
    return console.log(`Checked ${result.results} result${result.results === 1 ? "" : "s"} (${checks.filter(Boolean).join(", ")}).`);
  }
  const index = readIndex(values.index);
  if (cmd === "render") return process.stdout.write(renderGuide(index));
  if (cmd === "show") {
    const item = index.results.find(entry => entry.id === params[0]);
    if (!item) throw new IndexError("not_found", `No result with ID ${params[0]}. Try theorems list.`);
    if (values.json) return print({ document: index.document, verification: index.verification, result: item });
    console.log([
      item.title, item.question,
      "Assumptions: " + item.assumptions,
      "Result: " + item.conclusion,
      "Scope: " + item.scope,
      "Proof idea: " + item.idea,
      "Verification: " + index.verification,
      `Source: ${index.document.repository} at ${index.document.revision}\n${item.source.file}#${item.source.label}`,
      item.source.tex,
    ].join("\n\n"));
    return;
  }
  const results = search(index, values.query).map(({ id, title, question, source }) =>
    ({ id, title, question, source: { file: source.file, label: source.label } }));
  if (values.json) return print(results);
  if (!results.length) return console.log("No matching results.");
  for (const item of results) console.log(`${item.id}  ${item.question}`);
}

const args = process.argv.slice(2);
try {
  run(args);
} catch (error) {
  const code = error instanceof IndexError ? error.code :
    String((error as NodeJS.ErrnoException).code ?? "").startsWith("ERR_PARSE_ARGS") ? "usage" : "input";
  const message = error instanceof Error ? error.message : "Could not read the index.";
  const safe = message.replace(/[\x00-\x1f\x7f]/g, " ");
  console.error(args.includes("--json") ? JSON.stringify({ error: { code, message: safe } }) : `theorems: ${safe}`);
  process.exitCode = ["usage", "options"].includes(code) ? 2 : 1;
}
