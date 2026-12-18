# theorems.json

A paper can answer a question its abstract never mentions.
`theorems.json` gives a result its own entry, with the question it
answers, the assumptions it needs and a precise place to read it.

[Read a sample guide](examples/averages/) · [See the full index](examples/averages/theorems.json) · [Check the proof](examples/averages/paper/averages.tex)

## What would I put in the file?

Suppose one buoy reports a mean of 10 °C from 10 readings. Another
reports 20 °C from 30 readings. The average across **buoys** is 15 °C.
The average across **readings** is 17.5 °C. Which one do you need?

An author could put this entry beside the paper as `theorems.json`.

```json
{
  "version": "1.0.0",
  "title": "Combining readings from two buoys",
  "results": [
    {
      "id": "pooled-mean",
      "question": "Can I average two averages?",
      "assumptions": "Both groups contain observations. Every observation counts equally.",
      "conclusion": "Weight each mean by its group size. The simple average agrees exactly when the sizes or the means are equal.",
      "source": { "locator": "Theorem 1", "page": 1 }
    }
  ]
}
```

That is a complete index. You can share it with a PDF, keep your
existing filenames and add more entries later. No account, Git repository
or software installation is needed to write or read the file.

With the [CLI](docs/cli.md) installed, run `theorems list` to browse,
`theorems render` to print the guide and `theorems check --index-only`
to validate the index. The checker cannot verify a PDF page reference.

## What can I do with it?

- **Reading one paper?** Browse the [guide](examples/averages/). Check
  the assumptions and follow the reference to the original argument.
- **Searching several papers?** Ask the [command line tool](docs/cli.md)
  for matching entries. A search tool or AI assistant can use the same
  data and keep each answer tied to its source.
- **Revising a manuscript?** Include the exact labelled LaTeX statement.
  The checker flags a changed quotation. Review the summary and proof
  yourself. A page reference alone cannot be checked this way.

[Try three cases without seeing the answers](examples/averages/#does-the-result-apply).
Each asks whether the mean is 15 °C. Only the information about the
number of readings changes.

The [specification](SPECIFICATION.md) explains how to add a paper link,
a proof idea, limits on reuse or an exact source revision.

## Try it locally

With Node.js 24 or later, install the [npm package](https://www.npmjs.com/package/@krymonota/theorems-json)
and run the command in a directory containing a `theorems.json` file.

```sh
npm install --global --ignore-scripts @krymonota/theorems-json
theorems list
```

You can also download the `.tgz` archive from the [latest release](https://github.com/Krymonota/theorems.json/releases/latest)
and install it with `npm install --global --ignore-scripts ./NAME.tgz`,
using the name of the downloaded file.

To run the examples from a checkout with pnpm, use

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
node dist/cli.js list examples/*/theorems.json --root . --locate
node dist/cli.js show pooled-mean --index examples/averages/theorems.json
node dist/cli.js check --index examples/averages/theorems.json --root .
```

These two [worked examples](examples/) include LaTeX. The first example
command lists both questions with their source lines. The next shows
one answer and its original statement. The last checks the quoted text.

See [installation and usage](docs/cli.md),
[writing formulas for GitHub](docs/cli.md#writing-formulas-for-github)
or [the GitHub Action](docs/action.md).

## Related formats

[CITATION.cff](https://citation-file-format.github.io/) tells readers how
to cite the paper. [Literature Links](https://github.com/mathlib-initiative/literature-links)
can connect a passage to a Lean declaration.
[formalization.yaml](https://github.com/mathlib-initiative/formalization.yaml)
describes the origin and scope of a formalization.

[JSON Schema](schema/theorems.schema.json) · [Contributing](CONTRIBUTING.md) · [Changes](CHANGELOG.md) · [License](LICENSE)
