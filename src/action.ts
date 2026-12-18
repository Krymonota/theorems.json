import { checkIndex } from "./index.js";

const env = process.env;
try {
  const workspace = env.GITHUB_WORKSPACE;
  if (!workspace) throw new Error("Missing GITHUB_WORKSPACE.");
  const complete = env.INPUT_COMPLETE ?? "false";
  if (complete !== "true" && complete !== "false") throw new Error("complete must be true or false.");
  const result = checkIndex({
    workspace,
    index: env.INPUT_INDEX || "theorems.json",
    root: env.INPUT_ROOT || ".",
    guide: env.INPUT_GUIDE || undefined,
    complete: complete === "true",
  });
  console.log(`Checked ${result.results} theorem(s) against the local TeX source.`);
} catch (error) {
  // Action commands are parsed from stdout. Never let a document add a second command.
  const text = error instanceof Error ? error.message : "Index check failed.";
  const escaped = text.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
  console.log("::error::" + escaped);
  process.exitCode = 1;
}
