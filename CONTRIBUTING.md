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

## Test a release

After the tests pass, run `pnpm check:package` with Bash, Node.js and
npm available. It packs the CLI and library, installs the archive in an
empty directory with the registry offline and checks the public API.
The archive, schema and SHA-256 checksums go in `release/`.

The GitHub workflow performs the same checks when the repository becomes
public, on pushes to `main`, on pull requests and on manual runs. For a
release, download the artifact from the successful run for that commit
and verify `SHA256SUMS`. Publish the exact archive that passed the checks.
The check workflow has read-only repository permissions.
