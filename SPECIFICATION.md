# Theorem index specification

A file named `theorems.json` describes selected results of one manuscript.
It is a UTF-8 JSON object with unique keys. The [JSON Schema](schema/theorems.schema.json)
uses draft 2020-12. The format covers Git repositories and labelled
LaTeX theorem environments. No central registry is required.

## Document

| Key | Meaning |
| --- | --- |
| `version` | Format version. Use the value required by the [schema](schema/theorems.schema.json). |
| `title` | Title of the manuscript. |
| `document.repository` | HTTPS URL of the source repository. |
| `document.revision` | Full 40-character lowercase hexadecimal Git commit ID of the indexed source. |
| `verification` | What was actually checked, including the limits of any formal proof or calculation. |
| `results` | A nonempty array. Put results in reading order. |
| `$schema` | Optional schema location for editors. The validator uses its bundled schema and never fetches this value. |

Pin a commit that already contains the manuscript. A later commit can
add the index without requiring a self-referential hash. When the paper
changes, review the entire guide against the new source before changing
the pin. The pin identifies a source version, not a publication date.

## Result

Each entry needs all the fields below. The strings use ordinary prose
with inline math between single dollar signs. For display math put double
dollar signs on separate lines around the formula. In JSON, write
two backslashes for a single TeX backslash. Keep identifiers stable when
moving or renumbering a result. Give a materially different claim a new ID.

| Key | What to write |
| --- | --- |
| `id` | A short identifier unique within the index, such as `pooled-mean`. |
| `title` | A heading that helps a reader choose between results. |
| `question` | The question answered by the theorem. |
| `assumptions` | Objects, parameter ranges, data and boundary conditions. |
| `conclusion` | A precise summary. Preserve the order of quantifiers. |
| `idea` | The step that makes the proof work. |
| `scope` | A tempting inference the theorem leaves undecided or rules out. |
| `source.file` | Relative path to the TeX file in the pinned repository. |
| `source.label` | Unique LaTeX label on the theorem itself, outside any inner environment. |
| `source.tex` | Entire literal block from the opening theorem command through its closing command, using LF line endings. |

The pair of file and label must be unique. For a concrete example see
[the index](examples/minimal/theorems.json) beside [the source](examples/minimal/paper/example.tex).
The guide can omit secondary conclusions. Check the surrounding definitions
and references in the original paper before using the result.

## What a successful check means

The schema checks shape and required fields. The [CLI](docs/cli.md) and
[Action](docs/action.md) also reject duplicate keys, IDs and source
locations. By default they compare each excerpt with a local TeX file.
They do not fetch a commit, resolve macros, check proofs or certify that
the prose is equivalent to the theorem. Check the Git revision separately.

The scanner recognizes literal, non-nested `theorem` environments. Put
the label just after `\begin{theorem}` or its optional title. A theorem
may contain a labelled equation. A label inside an inner environment or
between `\[` and `\]` cannot identify the theorem.
The scanner skips line comments and respects escaped backslashes and
percent signs. It does not interpret verbatim environments, conditionals
or macro expansions. Avoid these around the indexed commands.

The optional guide check compares Markdown after normalizing line endings.
Complete coverage is a separate option for projects that index every
theorem directly in `paper/*.tex`. Treat third-party TeX and Markdown as
untrusted input.
