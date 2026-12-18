# Theorem index specification

A `theorems.json` file describes selected results from one paper.
Start with [one complete entry](README.md#what-would-i-put-in-the-file).
Keep the file with the paper or share it on its own with a link to the
source. The [JSON Schema](schema/theorems.schema.json) uses draft 2020-12.
Use UTF-8 and unique JSON keys.

## The minimum

Use `"version": "1.0.0"`, the paper's `title` and a nonempty `results`
array in reading order. Each result needs five fields.

| Key | What to write |
| --- | --- |
| `id` | A short, stable ID unique within this index, such as `pooled-mean`. |
| `question` | What would a reader ask before learning the technical name? |
| `assumptions` | Objects, parameter ranges, units and conditions the result requires. |
| `conclusion` | What follows, with the original quantifiers and boundary cases. |
| `source` | A precise [reading reference or LaTeX excerpt](#source). |

Keep an ID when renumbering a result. Give a materially different claim
a new ID. Prose can include inline math between single dollar signs.
For display math put double dollar signs on separate lines around the
formula. Escape a TeX backslash in JSON by writing it twice.

## Source

Choose one form per entry. You can mix forms in the same index.

**Reading reference.** Supply a `locator`, such as `"Theorem 2(b)"`,
`"Table 3, last column"` or `"Section 4, second paragraph"`. An optional
`page` counts PDF pages from one, including the cover. Put any printed
page number in the locator if it differs.

```json
{ "locator": "Theorem 2(b)", "page": 7 }
```

The pair of locator and page must be unique. A reference helps readers
find a passage. The tool does not open a PDF or check the passage.

**LaTeX excerpt.** Use `theorems extract FILE LABEL --json` to copy
these three fields as a single object. See a [worked index](examples/averages/theorems.json)
and its [source](examples/averages/paper/averages.tex).

| Key | Meaning |
| --- | --- |
| `file` | Relative path to the TeX file, with forward slashes. |
| `label` | Unique literal label on the statement itself. |
| `tex` | Entire literal block including the opening and closing commands, with LF line endings. |

Each file and label pair must be unique. Paths are relative to the
index directory unless you set a different source root. Absolute paths,
parent traversal and symlinks are excluded.

## Optional context

A result may add a short `title`, the proof's central `idea` and a
`scope` note about a tempting inference that the result leaves open
or rules out. The guide omits fields you leave out.

At the top level, `verification` describes what was actually checked
and the limits of any computation or formal proof. An optional `$schema`
can point editors to a schema. The checker always uses its bundled copy.

If the title alone would leave the source ambiguous, add one of these
`document` objects.

| Source | Example |
| --- | --- |
| A PDF shared with the index | `{"file": "notes.pdf"}` |
| An online paper | `{"url": "https://example.org/paper"}` |
| A Git snapshot | `{"repository": "https://example.org/project", "revision": "…"}` |

For Git, replace the ellipsis with a full 40-character lowercase
commit ID. Pin a commit that already contains the manuscript. A later
commit can add the index. Check the revision separately. A commit
identifies a source version and says nothing about publication status.

## Optional application cases

A result may include a nonempty `cases` array. Give each case the facts
in `given`, a precise `claim`, one `verdict` and a short `reason`.

| Verdict | What the author means |
| --- | --- |
| `supported` | The facts and the result imply the claim. Show the inference. |
| `refuted` | The claim is false. Give a calculation, contradiction or counterexample. |
| `undetermined` | The information supplied does not settle the claim. Explain what is missing or show two compatible outcomes. |

A failed hypothesis alone does not refute a claim. Compare the
[three buoy cases](examples/averages/#does-the-result-apply). They keep
the claim fixed and change only the information about the counts.

Cases are author annotations. They do not change the theorem, enter
the search text or certify the answers. Within one result, repeat
neither the same facts and claim nor a conflicting verdict for them.
The checker compares the pair of strings after trimming their edges.

## What the checks establish

- `check --index-only` checks structure, keys, IDs and source references
  without reading the paper. It also checks a guide if you supply `--guide`.
- `check` additionally compares every quoted statement against local TeX.
  It fails if even one result has only a reading reference.
- `list --locate` checks the matched statements and returns their line
  ranges. A search covers only the entries the author supplied.
- `--guide FILE` compares the rendered Markdown after normalizing line
  endings. `--complete` is a separate, optional coverage check.

The scanner recognizes literal, non-nested `theorem` environments.
Put the label just after `\begin{theorem}` or its optional title.
Labels inside an inner environment or between `\[` and `\]` cannot
identify the theorem. The scanner skips line comments and respects
escaped backslashes and percent signs. It does not interpret verbatim
environments, conditionals or macro expansions.

Neither the [CLI](docs/cli.md) nor the [Action](docs/action.md) verifies
proofs, the prose summaries, source revisions or the suitability of
a result for your application. Read the surrounding definitions, tables
and references. Treat third-party TeX and Markdown as untrusted input.

## Compatibility

The checker accepts earlier `0.1.0` indexes with their original required
fields, including the Git revision, verification note and exact TeX.
The `0.2.0` draft is also accepted. Use `1.0.0` for new indexes.
Older checkers may reject a newer format version.
