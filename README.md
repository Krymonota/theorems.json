# theorems.json

`theorems.json` is a machine-readable index of the results in a research
paper. It helps readers **find a theorem that answers their question**
and see which assumptions they need to check before using it.

An abstract describes a paper as a whole. A result you could use may
appear only halfway through it. Authors can give that result its own
entry in `theorems.json`. Readers can browse a guide generated from the
file. Search tools and AI assistants can use the same entries to compare
results across papers and point readers to the original statements.

The two source examples cover [combining readings from two buoys](examples/averages/paper/averages.tex)
and [squaring before or after averaging](examples/minimal/paper/example.tex).
Each has a labelled theorem and a short proof.

[Specification](SPECIFICATION.md) · [JSON Schema](schema/theorems.schema.json) · [License](LICENSE)
