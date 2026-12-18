# theorems.json

`theorems.json` is a machine-readable index of the results in a research
paper. It helps readers **find a theorem that answers their question**
and see which assumptions they need to check before using it.

An abstract describes a paper as a whole. A result you could use may
appear only halfway through it. Authors can give that result its own
entry in `theorems.json`. Readers can browse a guide generated from the
file. Search tools and AI assistants can use the same entries to compare
results across papers and point readers to the original statements.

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

[Specification](SPECIFICATION.md) · [JSON Schema](schema/theorems.schema.json) · [License](LICENSE)
