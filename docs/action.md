# Check a theorem index on GitHub

The Action runs the same source check as `theorems check`. It reads files
in the checked-out repository. It does not install dependencies, execute
LaTeX, write files or require a registry token.

For a workflow in this repository, check out the code before running
`uses: ./`. The [test workflow](../.github/workflows/check.yml) includes
a working example. To use the Action from another repository, pin an
accessible revision of the toolkit. Replace `FULL_COMMIT_SHA` with a
reviewed 40-character commit ID.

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
| `complete` | `false` | Require every literal theorem in `paper/*.tex` under the source root |

Omit `complete` when the index covers only selected results. Omit
`guide` if you do not maintain a generated Markdown file. Paths must
stay inside the checkout and cannot contain symbolic links.

A passing check says nothing about the mathematical validity of a proof.
The [specification](../SPECIFICATION.md) describes the LaTeX subset.
