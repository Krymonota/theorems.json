import { checkIndex } from "./index.js";

const env = process.env;

function flag(name: string): boolean {
  const value = env["INPUT_" + name.toUpperCase()] ?? "false";
  if (value !== "true" && value !== "false") throw new Error(`${name} must be true or false.`);
  return value === "true";
}

try {
  const workspace = env.GITHUB_WORKSPACE;
  if (!workspace) throw new Error("Missing GITHUB_WORKSPACE.");
  const result = checkIndex({
    workspace,
    index: env.INPUT_INDEX || "theorems.json",
    root: env.INPUT_ROOT || ".",
    guide: env.INPUT_GUIDE || undefined,
    complete: flag("complete"),
    indexOnly: flag("index_only"),
  });
  if (result.sources) {
    console.log(`Checked ${result.results} theorem(s) against the local TeX source.`);
  } else {
    console.log(`Checked ${result.results} index entry or entries. No source text was checked.`);
  }
} catch (error) {
  // Action commands are parsed from stdout. Never let a document add a second command.
  const text = error instanceof Error ? error.message : "Index check failed.";
  const escaped = text.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
  console.log("::error::" + escaped);
  process.exitCode = 1;
}
