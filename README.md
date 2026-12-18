# theorems.json

`theorems.json` is a machine-readable index of the results in a research
paper. It helps readers **find a theorem that answers their question**
and see which assumptions they need to check before using it.

An abstract describes a paper as a whole. A result you could use may
appear only halfway through it. Authors can give that result its own
entry in `theorems.json`. The same file gives readers a short guide,
lets search tools and AI assistants locate results across papers, and
flags quoted statements that have changed in the LaTeX source.

## What does one entry look like?

Imagine looking for a way to combine measurements from two buoys.
You might search for “average of averages” without knowing the term
*pooled mean*. An author can put both in the same entry.

Here is a shortened version of the [sample entry](examples/averages/theorems.json).

| Field | What a reader learns |
| --- | --- |
| `title` | The pooled mean |
| `question` | Can I average two averages? |
| `assumptions` | Each reading counts equally. You know how many readings each buoy supplied. |
| `conclusion` | Weight each average by its number of readings. |
| `idea` | Recover the two totals, add them and divide by the total number of readings. |
| `scope` | Giving each buoy equal weight answers a different question. |

That last distinction matters. Suppose one buoy averages 10 °C over
10 readings and the other averages 20 °C over 30 readings. The average
across **buoys** is 15 °C. The average across **readings** is 17.5 °C.

The `source` field preserves the exact LaTeX statement and its location.
A reader can check both the rule and its limits in the original paper.

[Read the generated guide](examples/averages/) · [Inspect the proof](examples/averages/paper/averages.tex) · [Both introductory examples](examples/)

## Try the command line

Use Node.js 24 and pnpm from a checkout of this repository.
Build once, then try these commands on the example.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
node dist/cli.js list examples/*/theorems.json --root . --locate
node dist/cli.js show pooled-mean --index examples/averages/theorems.json
node dist/cli.js check --index examples/averages/theorems.json --root .
```

The first example command lists both questions with their source lines.
The next shows one answer and the original statement. The last checks
the quoted text against the local TeX. A reader still needs to check
the summary and the proof.

## Add an index to a paper

Start with [one complete entry](examples/averages/theorems.json).
Choose a theorem and write the question a reader might ask. Record
its assumptions, conclusion, proof idea and limits. Use `theorems extract`
to copy the original statement and record the Git revision of the paper.
Save the index as `theorems.json` in the paper repository.

The [command line guide](docs/cli.md) covers local installation, search,
JSON output and generating `THEOREMS.md`. The [GitHub Action](docs/action.md)
runs the same checks on a pull request.

[Specification](SPECIFICATION.md) · [JSON Schema](schema/theorems.schema.json) · [Contributing](CONTRIBUTING.md)

## Related formats

[CITATION.cff](https://citation-file-format.github.io/) tells readers how
to cite the paper. [Literature Links](https://github.com/mathlib-initiative/literature-links)
can connect a passage to a Lean declaration.
[formalization.yaml](https://github.com/mathlib-initiative/formalization.yaml)
describes the origin and scope of a formalization. You can index a theorem
even if its only proof is on paper.

[Changes](CHANGELOG.md) · [License](LICENSE)
