# Vendored bridge dependencies

The Programmer bridge keeps **one** registry dependency:

- `@anthropic-ai/claude-agent-sdk` (exact version in `package.json`)

Every other JavaScript package the lockfile resolves (including `@anthropic-ai/sdk`,
`@modelcontextprotocol/sdk`, `zod`, Express/Hono stack pieces, and so on) lives under
`bridge/vendor/` and is committed to git. Optional `@anthropic-ai/claude-agent-sdk-*`
platform binaries are **not** installed; the SDK uses the installed `claude` CLI.

Codex does not use these packages. It only needs Node and the `codex` CLI.

## Install / run (users)

```sh
cd bridge
npm run bootstrap
npm test
```

`npm run bootstrap`:

1. Fetches **only** `@anthropic-ai/claude-agent-sdk` from the npm registry into a
   fresh `node_modules/` (`--omit=optional --ignore-scripts --legacy-peer-deps
   --no-save --no-package-lock`).
2. Copies every package from `vendor/` into `node_modules/`, filling peers and
   transitive deps without removing the Agent SDK.
3. Never runs package lifecycle scripts.

Do **not** run `npm ci` / `npm install` for day-to-day setup. Those commands pull the
full transitive tree from the registry and fight the vendor layout.

`node_modules/` and `.npm-cache/` remain gitignored. After bootstrap, Claude support
expects `node_modules/@anthropic-ai/claude-agent-sdk/package.json` to exist.

## What is vendored

See `vendor/MANIFEST.json` for the package name/version list produced from the lockfile.
The Agent SDK itself is listed under `skipped_registry_packages` and is not copied into
`vendor/`.

Lifecycle scripts from vendored packages are never run (copy-only materialization, and
`--ignore-scripts` for the Agent SDK install).

## Refresh the vendor tree (maintainers)

When transitive dependencies must change (new Agent SDK peer range, security bump of a
vendored package, and so on), rebuild from the lockfile:

```sh
cd bridge
rm -rf node_modules
npm ci --omit=optional --ignore-scripts
npm run sync-vendor
npm run bootstrap
npm test
```

`npm run sync-vendor` replaces `vendor/` with every top-level package from
`node_modules` except `@anthropic-ai/claude-agent-sdk*`, then rewrites
`vendor/MANIFEST.json`.

Keep package versions aligned with `package-lock.json`. Do not upgrade packages unless
that is the goal of the change.

For bumping **only** the official Anthropic Agent SDK (and optionally leaving
`@anthropic-ai/sdk` on the registry), see [`../VENDOR_UPDATE.md`](../VENDOR_UPDATE.md).

## Layout

| Path | Role |
|---|---|
| `vendor/` | Committed transitive packages (hoisted layout matching npm) |
| `vendor/MANIFEST.json` | Names/versions copied from the last sync |
| `scripts/bootstrap.mjs` | User install: vendor → `node_modules` + Agent SDK |
| `scripts/sync-vendor.mjs` | Maintainer refresh of `vendor/` |
| `scripts/vendor-lib.mjs` | Shared copy/skip helpers |
| `package-lock.json` | Still authoritative for versions when refreshing |
