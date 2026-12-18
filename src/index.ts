import { lstatSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { visit } from "jsonc-parser";
import validate from "index-validator";

export const version = PACKAGE_VERSION;

export interface Source {
  file: string;
  label: string;
  tex: string;
}

/** A precise place to read, without a claim that the text was checked. */
export interface Reference {
  locator: string;
  page?: number;
}

export type DocumentLocation =
  | { repository: string; revision: string }
  | { url: string }
  | { file: string };

export interface ApplicationCase {
  given: string;
  claim: string;
  verdict: "supported" | "refuted" | "undetermined";
  reason: string;
}

export interface Result {
  id: string;
  title?: string;
  question: string;
  assumptions: string;
  conclusion: string;
  idea?: string;
  scope?: string;
  source: Source | Reference;
  cases?: ApplicationCase[];
}

export interface TheoremIndex {
  version: "0.1.0" | "0.2.0" | "1.0.0";
  title: string;
  document?: DocumentLocation;
  verification?: string;
  results: Result[];
  $schema?: string;
}

export class IndexError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
  }
}

export function schema(): object {
  return JSON.parse(readFileSync(new URL("../schema/theorems.schema.json", import.meta.url), "utf8"));
}

function uniqueKeys(text: string): void {
  // JSON.parse alone silently keeps the last value for a repeated key.
  const stack: Set<string>[] = [];
  visit(text, {
    onObjectBegin() { stack.push(new Set()); },
    onObjectProperty(key, _offset, _length, line) {
      const current = stack.at(-1)!;
      if (current.has(key)) {
        throw new IndexError("duplicate_key", `Line ${line + 1}: repeated key ${JSON.stringify(key)}.`);
      }
      current.add(key);
    },
    onObjectEnd() { stack.pop(); },
  });
}

export function parseIndex(text: string): TheoremIndex {
  let data: unknown;
  try {
    data = JSON.parse(text);
    uniqueKeys(text);
  } catch (error) {
    if (error instanceof IndexError) throw error;
    throw new IndexError("json", "Expected a UTF-8 JSON document with no comments or trailing commas.");
  }
  if (!validate(data)) {
    const issue = validate.errors![0]!;
    const extra = issue.params.additionalProperty;
    throw new IndexError("schema",
      `${issue.instancePath || "/"} ${issue.message}${extra ? " (" + extra + ")" : ""}.`);
  }
  const index = data as TheoremIndex;
  const ids = new Set<string>();
  const places = new Set<string>();
  for (const result of index.results) {
    const { id, source } = result;
    const cases = new Set<string>();
    for (const { given, claim } of result.cases ?? []) {
      const key = JSON.stringify([given.trim(), claim.trim()]);
      if (cases.has(key)) throw new IndexError("duplicate_case", `${id}: repeated case with the same facts and claim.`);
      cases.add(key);
    }
    const location = "tex" in source
      ? `${source.file}#${source.label}`
      : JSON.stringify([source.locator, source.page]);
    if (ids.has(id)) throw new IndexError("duplicate_id", `Repeated result ID: ${id}.`);
    if (places.has(location)) throw new IndexError("duplicate_source", `Repeated source: ${location}.`);
    ids.add(id);
    places.add(location);
  }
  return index;
}

function readText(path: string): string {
  if (!lstatSync(path).isFile()) {
    throw new IndexError("path", `Expected a regular file: ${path}.`);
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(path)).replace(/\r\n?/g, "\n");
}

// Reject symlinks at every level, including directories used for coverage checks.
function inside(root: string, file: string): string {
  const base = realpathSync(root);
  const rel = relative(base, resolve(base, file));
  if (isAbsolute(file) || isAbsolute(rel) || rel === ".." || rel.startsWith(".." + sep)) {
    throw new IndexError("path", `Path outside the repository: ${file}.`);
  }
  let path = base;
  for (const part of rel.split(sep)) {
    path = join(path, part);
    if (lstatSync(path).isSymbolicLink()) {
      throw new IndexError("path", `Symbolic link in path: ${file}.`);
    }
  }
  return path;
}

export function readIndex(path = "theorems.json"): TheoremIndex {
  return parseIndex(requireFile(() => readText(path),
    `No index at ${path}. Start in the paper repository or use --index FILE.`));
}

function requireFile<T>(read: () => T, hint: string): T {
  try {
    return read();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new IndexError("input", hint);
    throw error;
  }
}

interface Block {
  start: number;
  tex: string;
}

function readTheorems(root: string, file: string) {
  const text = requireFile(() => readText(inside(root, file)),
    `No source file at ${file}. Check the source root and the path in the index.`);
  const parts: Block[] = [];
  const labels = new Map<string, Block | null>();
  const nested: string[] = [];
  let current: Block | undefined;

  // Consume escaped backslashes and percent signs first. Comments may
  // contain commands. Keep offsets into the original for verbatim quotes.
  const tokens = /\\\\|\\%|%[^\n]*|\\(begin|end|label)\s*\{([a-zA-Z0-9:_.@*-]+)\}|\\[\[\]]/g;
  for (const match of text.matchAll(tokens)) {
    const [token, command, name] = match;
    if (command === "label" && name) {
      // Remember all labels for uniqueness, but only a direct label can
      // identify the theorem. A nested equation has its own reference.
      const owner = nested.length ? undefined : current;
      labels.set(name, labels.has(name) ? null : owner ?? null);
    } else if (command === "begin" && name === "theorem") {
      if (current) throw new IndexError("tex", `Nested theorem in ${file}.`);
      current = { start: match.index, tex: "" };
    } else if (command === "end" && name === "theorem") {
      if (!current) throw new IndexError("tex", `Unmatched end of theorem in ${file}.`);
      if (nested.length) throw new IndexError("tex", `Unclosed ${nested.at(-1)} in a theorem in ${file}.`);
      current.tex = text.slice(current.start, match.index + token.length);
      parts.push(current);
      current = undefined;
    } else if (current && (command === "begin" || token === "\\[")) {
      nested.push(name ?? "display math");
    } else if (current && (command === "end" || token === "\\]")) {
      if (nested.pop() !== (name ?? "display math")) {
        throw new IndexError("tex", `Unexpected ${token} in a theorem in ${file}.`);
      }
    }
  }
  if (current) throw new IndexError("tex", `Unclosed theorem in ${file}.`);
  return {
    parts,
    select(label: string) {
      const part = labels.get(label);
      if (!part) {
        throw new IndexError("label", `Expected a unique label ${label} directly on a theorem in ${file}.`);
      }
      return part;
    },
    line(part: Block) {
      return text.slice(0, part.start).split("\n").length;
    },
  };
}

export function extract(file: string, label: string, root = "."): Source {
  if (!/^(?:(?!\.{1,2}\/)[^/\\:<>\x22|\x00-\x1f]+\/)*[^/\\:<>\x22|\x00-\x1f]+\.tex$/.test(file) ||
      !/^[a-zA-Z0-9:_.-]+$/.test(label)) {
    throw new IndexError("source", "Use a relative .tex path and a literal LaTeX label.");
  }
  return { file, label, tex: readTheorems(root, file).select(label).tex };
}

export function search(index: TheoremIndex, query = ""): Result[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return index.results.filter(({id, title, question, assumptions, conclusion, idea, scope, source}) => {
    const key = "tex" in source ? source.label : source.locator;
    const haystack = [id, title, question, assumptions, conclusion, idea, scope, key]
      .join(" ").toLowerCase();
    return words.every(word => haystack.includes(word));
  });
}

// Parse a file only once even when several results share it.
function sourceReader(root: string) {
  const cache = new Map<string, ReturnType<typeof readTheorems>>();
  function load(file: string) {
    const cached = cache.get(file);
    if (cached) return cached;
    const parsed = readTheorems(root, file);
    cache.set(file, parsed);
    return parsed;
  }
  function match({ id, source }: Result) {
    if (!("tex" in source)) {
      throw new IndexError("reference_only",
        `${id} has a reading reference without a TeX excerpt. Use check --index-only for structural checks.`);
    }
    const parsed = load(source.file);
    const block = parsed.select(source.label);
    if (block.tex !== source.tex) {
      throw new IndexError("stale_source", `${id}: review the changed theorem at ${source.file}#${source.label}.`);
    }
    return { parsed, block };
  }
  return { load, match };
}

/** Return one-based, inclusive line ranges after comparing the exact local statements. */
export function locate(results: readonly Result[], root = ".") {
  const reader = sourceReader(root);
  return results.map(result => {
    const { parsed, block } = reader.match(result);
    const line = parsed.line(block);
    return { line, endLine: line + block.tex.split("\n").length - 1 };
  });
}

export function formatReference(source: Reference): string {
  return source.page ? `${source.locator}, PDF page ${source.page}` : source.locator;
}

function guidePath(file: string): string {
  return file.split("/").map(part => encodeURIComponent(part)
    .replaceAll("(", "%28").replaceAll(")", "%29")).join("/");
}

export function renderGuide(index: TheoremIndex, sourceBase = ""): string {
  const lines = ["# " + index.title, ""];
  const doc = index.document;
  if (doc && "url" in doc) lines.push(`[Read the paper](<${doc.url}>)`, "");
  if (doc && "file" in doc) lines.push(`[Read the paper](${sourceBase}${guidePath(doc.file)})`, "");
  const multiple = index.results.length > 1;
  if (multiple) {
    for (const [i, result] of index.results.entries()) {
      lines.push(`${i + 1}. [${result.question}](#result-${result.id})`);
    }
    lines.push("");
  }
  for (const item of index.results) {
    const src = item.source;
    if (multiple) lines.push(`<a name="result-${item.id}"></a>`, "");
    lines.push("## " + (item.title ?? item.question), "");
    if (!multiple && item.title && item.title !== item.question) lines.push(item.question, "");
    lines.push("**Assumptions.** " + item.assumptions, "", "**Result.** " + item.conclusion, "");
    if (item.scope) lines.push("**Scope.** " + item.scope, "");
    if (item.idea) {
      lines.push("<details>", "<summary>Proof idea</summary>", "", item.idea, "", "</details>", "");
    }
    if (item.cases) {
      lines.push("### Does the result apply?", "");
      for (const [i, example] of item.cases.entries()) {
        lines.push(
          `**Case ${i + 1}.** ${example.given}`, "",
          `**Claim.** ${example.claim}`, "",
          "<details>", "<summary>Show the answer</summary>", "",
          `**${example.verdict[0]!.toUpperCase()}${example.verdict.slice(1)}.** ${example.reason}`, "",
          "</details>", ""
        );
      }
    }
    if ("tex" in src) {
      lines.push("[Original statement](" + sourceBase + guidePath(src.file) + ") · \`" + src.label + "\`", "");
    } else {
      lines.push("**Source.** " + formatReference(src), "");
    }
  }
  if (index.verification) lines.push("## What was checked", "", index.verification, "");
  return lines.join("\n");
}

export interface CheckOptions {
  index?: string;
  root?: string;
  guide?: string;
  complete?: boolean;
  indexOnly?: boolean;
  /** When set, confine every input including the index to this checkout. */
  workspace?: string;
}

export function checkIndex(options: CheckOptions = {}) {
  const { guide, complete = false, indexOnly = false, workspace } = options;
  if (indexOnly && (complete || (options.root && !workspace))) {
    throw new IndexError("options", "Index-only validation cannot check a source root or coverage.");
  }
  const file = options.index ?? "theorems.json";
  const path = workspace
    ? requireFile(() => inside(workspace, file), `No index at ${file}. Check the Action's index input.`)
    : resolve(file);
  const index = readIndex(path);
  const root = workspace
    ? inside(workspace, options.root ?? ".")
    : resolve(options.root ?? dirname(path));
  const checked = new Set<Block>();
  const reader = sourceReader(root);
  if (!indexOnly) {
    for (const result of index.results) {
      const { block } = reader.match(result);
      if (checked.has(block)) throw new IndexError("duplicate_source", `${result.id}: theorem already indexed.`);
      checked.add(block);
    }
  }
  if (complete) {
    const paper = requireFile(() => inside(root, "paper"),
      "Complete coverage requires a paper/ directory under the source root.");
    for (const file of readdirSync(paper).sort()) {
      if (!file.endsWith(".tex")) continue;
      const name = "paper/" + file;
      const parsed = reader.load(name);
      for (const block of parsed.parts) {
        if (!checked.has(block)) {
          throw new IndexError("unlisted", `Unlisted theorem in ${name} at line ${parsed.line(block)}.`);
        }
      }
    }
  }
  if (guide) {
    const actual = requireFile(() => readText(inside(root, guide)),
      `No guide at ${guide}. Create it with theorems render or omit the guide check.`);
    if (actual !== renderGuide(index)) {
      throw new IndexError("stale_guide", `${guide} is out of date. Regenerate it with theorems render.`);
    }
  }
  return { ok: true, results: index.results.length, sources: !indexOnly, complete, guide: guide ?? null };
}
