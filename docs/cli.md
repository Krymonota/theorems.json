# Using the command line

Build with Node.js 24 and the pnpm version pinned in `package.json`.
Run these commands from the toolkit checkout.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
node dist/cli.js --help
```

To install the command for use in other directories, run `pnpm pack` and
install the resulting tarball with `pnpm add -g ./NAME.tgz`, replacing
`NAME.tgz` with the printed filename. The package includes its runtime
dependencies. No registry account is needed to use a local tarball.

## Read a paper

From a repository with a `theorems.json`, run

```sh
theorems list
theorems list --query average
theorems show pooled-mean
```

The example ID belongs to the [buoy example](../examples/averages/).
Use the IDs returned by `list` for other papers. Search ignores case
and matches all query terms as substrings in the question, summaries,
title, ID or label. An empty list means no text matched.

Use `--index PATH` to select a different index. Add `--json` to
`list`, `show`, `extract` or `check` for machine-readable output.
`show --json` includes the source revision, verification note and
complete result. `theorems schema` prints the bundled schema.

## Find results across papers

From a directory containing several paper repositories, run

```sh
theorems list */theorems.json --query "upper bound" --locate
```

Each match names its index, ID, question and source. Use the ID and
index together with `theorems show ID --index PATH`. The same ID may
mean something else in another paper.

`--locate` compares the matched statements with local TeX and prints
their line ranges. Look around the statement for definitions, examples
and stronger special cases. Omit the flag if you only have the indexes.
An empty result does not rule out a relevant passage in the paper.

With positional files, `list --json` adds `index` and `document` to each
match. With `--locate`, `source.line` and `source.endLine` are one-based
and inclusive. If any input fails, the command returns an error without
printing a partial list. A successful search with no matches returns `[]`.

## Prepare and check a guide

```sh
theorems extract paper/averages.tex pooled-mean --json
theorems check
theorems render > THEOREMS.md
theorems check --guide THEOREMS.md --complete
```

- `extract` takes a path and a literal LaTeX label. The JSON object
  fits the `source` field. Supply your own mathematical summary.
- `check` compares each excerpt with a local file. It looks next to
  the index by default. Set `--root DIR` to use another source tree.
  `extract` uses the working directory unless given `--root`.
- `--index-only` skips source checks for a detached index. It cannot
  be combined with a root, guide or coverage check.
- `render` prints Markdown. Redirecting it replaces the destination.
  The source paths in the guide are relative to the paper root.
- `--guide FILE` checks the guide relative to that root.
  `--complete` also requires all literal theorem environments directly
  in `paper/*.tex`. Omit this flag for a selective index.

Exit status 0 means success, 1 means an invalid input or missing result,
and 2 means invalid command usage. With `--json`, errors go to standard
error as one object with `error.code` and `error.message`.
The commands do not execute TeX or make network requests.

## Use the library

```js
import { readIndex, search } from "@krymonota/theorems-json"

const paper = readIndex("theorems.json")
const matches = search(paper, "pooled mean")
console.log(matches.map(result => result.id))
```
