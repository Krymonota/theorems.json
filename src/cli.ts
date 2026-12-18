#!/usr/bin/env node
import { parseArgs } from "node:util";
import { dirname, join } from "node:path";
import {
  checkIndex, extract, formatReference, IndexError, locate, readIndex, renderGuide,
  schema, search, version, type DocumentLocation,
} from "./index.js";

const help = `Usage: theorems <command> [options]

Read a paper
  list [FILE ...]             List questions from one or more theorem indexes.
    --query TEXT              Match all search terms, ignoring case.
    --locate                  Verify matched excerpts and print local line numbers.
  show ID                     Show a result and its source reference.
  cases ID                    Read the application cases for a result.
    --questions-only          Omit verdicts and reasons for a blind exercise.

Prepare an index
  extract FILE LABEL          Copy one labelled theorem from a relative TeX path to stdout.
  render                      Print the Markdown guide to stdout.
  schema                      Print the bundled JSON Schema.

Verify an index
  check                       Check the index against local TeX sources.
    --index-only              Check the structure without a TeX comparison.
    --guide FILE              Also compare a guide relative to the source root.
    --complete                Require every literal theorem in paper/*.tex.

Options
  --index FILE                Index to read (default: theorems.json).
  --root DIR                  Source root for check, extract or list --locate.
  --json                      Structured list, show, extract or check output and errors.
  -h, --help                  Show this help.
  -v, --version               Print the tool version.

Examples
  theorems list --query "average"
  theorems list */theorems.json --locate
  theorems show pooled-mean --json
  theorems extract paper/averages.tex pooled-mean --json
  theorems check --complete --guide THEOREMS.md

Commands never edit a file. Exit codes: 0 success, 1 invalid input or missing result, 2 usage error.`;

const options = {
  index: { type: "string" }, root: { type: "string" }, query: { type: "string" },
  guide: { type: "string" }, complete: { type: "boolean" }, json: { type: "boolean" },
  locate: { type: "boolean" }, "questions-only": { type: "boolean" },
  "index-only": { type: "boolean" },
  help: { type: "boolean", short: "h" }, version: { type: "boolean", short: "v" },
} as const;

const commands: Record<string, [number | null, string[]]> = {
  list: [null, ["index", "query", "json", "locate", "root"]],
  show: [1, ["index", "json"]],
  cases: [1, ["index", "json", "questions-only"]],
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

interface ListOptions {
  index?: string;
  root?: string;
  query?: string;
  locate?: boolean;
  json?: boolean;
}

function describe(doc: DocumentLocation | undefined): string | undefined {
  if (!doc) return undefined;
  if ("file" in doc) return doc.file;
  if ("url" in doc) return doc.url;
  return `${doc.repository} at ${doc.revision}`;
}

function list(params: string[], values: ListOptions) {
  if (params.length && values.index) usage("Use either positional index paths or --index.");
  if (values.root && !values.locate) usage("Use --root with list --locate.");
  const files = params.length ? params : [values.index ?? "theorems.json"];
  // Collect first so an unreadable index cannot produce a partial answer.
  const results = files.flatMap(file => {
    const index = readIndex(file);
    const items = search(index, values.query);
    const root = values.root ?? dirname(file);
    const ranges = values.locate ? locate(items, root) : undefined;
    return items.map(({ id, title, question, source }, i) => ({
      ...(params.length ? { index: file, paper: index.title, document: index.document } : {}),
      id, title, question,
      source: "tex" in source
        ? { file: source.file, label: source.label, ...ranges?.[i] }
        : source,
    }));
  });
  if (values.json) return print(results);
  if (!results.length) return console.log("No matching results.");
  for (const item of results) {
    const origin = item.index ? `${item.index}  ` : "";
    const summary = `${origin}${item.id}  ${item.question}`;
    if ("locator" in item.source) {
      console.log(`${summary}  [${formatReference(item.source)}]`);
      continue;
    }
    const { file, label, line, endLine } = item.source;
    const root = values.root ?? dirname(item.index ?? values.index ?? "theorems.json");
    const location = line ? `${join(root, file)}:${line}-${endLine}` : file;
    console.log(`${summary}  [${location}#${label}]`);
  }
}

function run(args: string[]) {
  const { values, positionals: [cmd, ...params] } = parseArgs({
    args, options, allowPositionals: true, strict: true
  });
  if (values.help || !args.length) return console.log(help);
  if (values.version) return console.log(version);
  if (!cmd || !Object.hasOwn(commands, cmd)) usage("Expected a command.");
  const [count, allowed] = commands[cmd]!;
  if (count !== null && params.length !== count) usage(`${cmd} expects ${count} positional argument(s).`);
  for (const [key, value] of Object.entries(values)) {
    if (!allowed.includes(key) || value === "") usage(`Invalid --${key} for ${cmd}.`);
  }
  if (cmd === "schema") return print(schema());
  if (cmd === "list") return list(params, values);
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
  if (cmd === "show" || cmd === "cases") {
    const item = index.results.find(entry => entry.id === params[0]);
    if (!item) {
      const file = values.index ?? "theorems.json";
      throw new IndexError("not_found", `No result with ID ${params[0]} in ${file}. Check the index path or run theorems list.`);
    }
    if (cmd === "cases") {
      const cases = item.cases ?? [];
      if (values.json) return print(values["questions-only"]
        ? cases.map(({ given, claim }) => ({ given, claim }))
        : cases);
      if (!cases.length) return console.log("No cases for this result.");
      for (const [i, example] of cases.entries()) {
        const answer = values["questions-only"] ? "" : `\n${example.verdict}: ${example.reason}`;
        console.log(`${i + 1}. ${example.given}\nClaim: ${example.claim}${answer}`);
      }
      return;
    }
    if (values.json) return print({
      ...(index.version !== "0.1.0" ? { paper: index.title } : {}),
      document: index.document, verification: index.verification, result: item,
    });
    const src = item.source;
    const reference = "tex" in src ? `${src.file}#${src.label}` : formatReference(src);
    const location = [index.title, describe(index.document), reference].filter(Boolean).join("\n");
    console.log([
      item.title !== item.question && item.title, item.question,
      "Assumptions: " + item.assumptions,
      "Result: " + item.conclusion,
      item.scope && "Scope: " + item.scope,
      item.idea && "Proof idea: " + item.idea,
      index.verification && "Verification: " + index.verification,
      item.cases && `Application cases: ${item.cases.length}. See theorems cases ${item.id}.`,
      "Source: " + location,
      "tex" in src && src.tex,
    ].filter(Boolean).join("\n\n"));
    return;
  }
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
