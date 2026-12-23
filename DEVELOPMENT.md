# Development

This guide is for contributors to `@sahytrex/qrcode`.

## Requirements

- Node.js 26 (see `.nvmrc`).
- npm (bundled with Node.js).

From the package directory, select Node.js 26 using your version manager and install the dependencies recorded in the lockfile.

```sh
npm ci
```

## Commands

| Command                | Purpose                                                              |
| ---------------------- | -------------------------------------------------------------------- |
| `npm run dev`          | Compile Node.js ES modules in watch mode                             |
| `npm run build`        | Build ES modules, CommonJS, browser bundles and declarations         |
| `npm run typecheck`    | Check TypeScript types                                               |
| `npm run lint`         | Run ESLint                                                           |
| `npm run lint:fix`     | Apply ESLint fixes                                                   |
| `npm run format`       | Format files with Prettier                                           |
| `npm run format:check` | Check formatting                                                     |
| `npm test`             | Build and run the automated tests                                    |
| `npm pack --dry-run`   | Build and inspect the files that will be included in the npm package |

Build before testing a distribution or importing it from an example. Run the type, lint, formatting and test checks before submitting changes.

## Project layout

- `src/` - TypeScript source, including shared builder logic and separate Node.js and browser entry points.
- `tests/` - Automated API and distribution tests.
- `examples/` - Usage examples.
- `docs/` - Additional documentation.
- `scripts/` - Distribution build tools.
- `dist/` - Generated JavaScript bundles and declaration files.

The root [README.md](README.md) documents the public package API. Document exported functions, types, options and fields with JSDoc so the TypeScript declaration files include IDE tooltips.

## CLI development

The existing CLI wrapper delegates to qrcode's command-line implementation. The planned public command is `st-qrcode`. Branded CLI development is deferred until the non-CLI API is complete.

For local testing:

```sh
npm run build
node dist/esm/cli.js --help
```

## Versions and release notes

The package version is 1.0.0 until the first public npm release. Keep package.json and package-lock.json aligned, and continue committing changes without incrementing the version during initial development.

Record user-facing changes in [CHANGELOG.md](CHANGELOG.md) under the unreleased version, using categories such as Added, Changed, Fixed, Deprecated, Removed and Security.

When publishing the first version, replace the Unreleased label in the 1.0.0 heading with the actual release date in YYYY-MM-DD format. After the first release, accumulate changes in a new Unreleased section and choose the next version according to semantic versioning. Move the changes into a dated version heading at release time.

Before a release, run the project checks and inspect the npm package with `npm pack --dry-run`.

The package license and first publication are pending.
