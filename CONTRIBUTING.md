# Contributing

Start with the [examples](examples/) and the [specification](SPECIFICATION.md).
Use Node.js 24 and the pnpm version in `package.json`.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm test
```

The CLI and Action both call the checker in `src/index.ts`. If you change
the schema, rebuild the validator. If you change the guide, update the
example guides and check their links. The tests compare the rendered
Markdown with those guides.

The Action runs directly from Git. Include the rebuilt `dist/action.js`,
`dist/index.js` and third-party notices when they change. The package
build generates the CLI entry point and library types. To test the
installable archive locally, see the [CLI guide](docs/cli.md).

For dependency updates, inspect the lockfile and rebuild with installation
scripts disabled. Keep GitHub Actions pinned to full commits. Report
security issues without including secrets or unpublished manuscript text.
