# Using the command line

With Node.js 24 or later, use the [npm package](https://www.npmjs.com/package/@krymonota/theorems-json).
For a specific version, include its number in the install command.

```sh
npm install --global --ignore-scripts @krymonota/theorems-json@1.0.0
theorems --version
```

To use a [release](https://github.com/Krymonota/theorems.json/releases/latest),
download the archive and `SHA256SUMS`. Compare the archive's SHA-256 hash
with the matching line in `SHA256SUMS`. Install the local archive as
described in the [README](../README.md#try-it-locally).

To build from source, use Node.js 24 and the pnpm version in `package.json`.
Run these commands from the toolkit checkout. The first install normally
needs a network connection to download packages and release metadata.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
node dist/cli.js --help
```

To install the command for use in other directories, run `pnpm pack` and
install the resulting tarball with `pnpm add -g ./NAME.tgz`, replacing
`NAME.tgz` with the printed filename. The package includes its runtime
dependencies. No registry account is needed to use a local tarball.
For a global install, set up the pnpm bin directory on your `PATH` first.
You can also call `node /path/to/theorems.json/dist/cli.js` directly.

## Read a paper

Save the [example from the README](../README.md#what-would-i-put-in-the-file)
as `theorems.json` in an empty directory. From that directory, run

```sh
theorems list --query average
theorems show pooled-mean
theorems render > THEOREMS.md
theorems check --index-only --guide THEOREMS.md
```

You do not need a Git repository, a network connection or a TeX installation.
The last command checks the index and guide. It does not read the PDF.

For other papers use the IDs returned by `list`. Search ignores case and
matches all query terms as substrings in the question, summaries, title,
ID or source reference. An empty list means no text matched.

Use `--index PATH` to select a different index. Add `--json` to
`list`, `show`, `extract` or `check` for machine-readable output.
`show --json` includes the complete result and any document location
or verification note the author supplied. `theorems schema` prints the bundled schema.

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

With positional files, `list --json` adds `index`, `paper` and any available
`document` to each match. With `--locate`, `source.line` and `source.endLine` are one-based
and inclusive. If any input fails, the command returns an error without
printing a partial list. A successful search with no matches returns `[]`.

## Try a case without seeing the answer

Some entries include examples of when a claim follows, fails or
remains undecided. From the toolkit checkout, run

```sh
node dist/cli.js cases pooled-mean --index examples/averages/theorems.json --questions-only
node dist/cli.js cases pooled-mean --index examples/averages/theorems.json
```

The first command prints only the facts and claims. The second includes
the author's verdicts and reasons. Both accept `--json`. An entry without
cases returns an empty array in JSON mode. For a blind exercise, give
the reader only the first output. The original index and `show --json`
contain the answers.

## Check a LaTeX excerpt

Try these commands from the toolkit root after building. Both examples
use paths relative to this repository, so pass `--root .`.

```sh
node dist/cli.js extract examples/averages/paper/averages.tex pooled-mean --json
node dist/cli.js check --index examples/averages/theorems.json --root .
```

For your own paper, `theorems extract FILE LABEL --json` prints a whole
`source` object. Copy it into an entry in place of the reading reference.
Keep your existing file layout. By default `extract` starts at the working
directory and `check` starts beside the index. Use `--root DIR` to override
these defaults. The default `check` expects an excerpt for every entry.

## Update a paper

1. Read the changed statement in context. Update assumptions, conclusion
   and scope as needed. A text comparison cannot do this for you.
2. Run `extract` again for each changed quotation. If you record a Git
   revision, commit the paper before recording its new hash.
3. Run `theorems render` to preview the guide. Redirect it to `THEOREMS.md`
   only if you intend to replace that file.
4. Run `theorems check --guide THEOREMS.md` to compare the guide and
   excerpts. For an index that includes reading references, use
   `theorems check --index-only --guide THEOREMS.md`. This skips all
   source comparisons. Use `list --locate --query ID` for a matched
   TeX entry. A query can match more than one result.

`--complete` is optional. It checks every literal `theorem` directly in
`paper/*.tex`. Omit it if you index selected results. A successful check
does not establish that the mathematics or the recorded revision is correct.

Exit status 0 means success, 1 means an invalid input or missing result,
and 2 means invalid command usage. With `--json`, errors go to standard
error as one object with `error.code` and `error.message`.
The commands do not execute TeX or make network requests.

## Writing formulas for GitHub

A guide can pass `theorems check --guide THEOREMS.md` and still show a
math error on GitHub. The check compares Markdown. GitHub processes
that Markdown before MathJax sees the formula.

In summaries and cases, use `\lt` and `\gt` for strict inequalities.
For braces after `\left` and `\right`, use `\lbrace` and `\rbrace`.
Otherwise the Markdown step can turn `<` into `&lt;` or strip the
backslash from `\{`.

In `theorems.json`, double each backslash as usual for a JSON string.

```json
{
  "assumptions": "Let $0 \\lt x \\lt 1$ and $y \\gt 1$.",
  "conclusion": "Then $\\min\\left\\lbrace x,y\\right\\rbrace=x$."
}
```

The generated Markdown uses single backslashes, as in `$y \gt 1$`.
Check spacing too. GitHub can turn `\,` into a visible comma even
when the formula renders. For a thin space before a differential,
write `f(x)\thinspace \mathrm{d}x` in Markdown.

Regenerate the guide and preview it on GitHub. Keep `source.tex`
exactly as extracted from the paper.

## Use the library

```js
import { readIndex, search } from "@krymonota/theorems-json"

const paper = readIndex("theorems.json")
const matches = search(paper, "pooled mean")
console.log(matches.map(result => result.id))
```
