# Check a theorem index on GitHub

By default the Action compares each quoted theorem with local LaTeX.
For an index with reading references, set `index_only: "true"`. This
checks the structure and any requested guide without reading the paper.
The Action does not install dependencies, execute LaTeX, write files or
require a registry token.

For a workflow in this repository, check out the code before running
`uses: ./`. The [test workflow](../.github/workflows/check.yml) includes
a working example. To use the Action from another repository, pin an
accessible revision of the toolkit. Replace `FULL_COMMIT_SHA` with a
reviewed 40-character commit ID. The following example assumes exact
LaTeX excerpts, a generated guide and complete coverage of `paper/*.tex`.

```yaml
name: Check theorems
on: [pull_request]
permissions:
  contents: read
jobs:
  check:
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1
        with:
          persist-credentials: false
      - uses: Krymonota/theorems.json@FULL_COMMIT_SHA
        with:
          guide: THEOREMS.md
          complete: "true"
```

| Input | Default | Meaning |
| --- | --- | --- |
| `index` | `theorems.json` | Path from the checkout to the index |
| `root` | `.` | Source directory relative to the checkout |
| `guide` | omitted | Markdown file relative to the source root to compare with the generated guide |
| `index_only` | `false` | Skip source comparisons. Incompatible with `complete`. |
| `complete` | `false` | Require every literal theorem in `paper/*.tex` under the source root |

For a PDF index, replace the example's `with` block with this one.

```yaml
        with:
          index_only: "true"
```

Omit `complete` when the index covers only selected results. Omit
`guide` if you do not maintain a generated Markdown file. Paths must
stay inside the checkout and cannot contain symbolic links.

A passing check says nothing about the mathematical validity of a proof.
The [specification](../SPECIFICATION.md) describes the LaTeX subset.
