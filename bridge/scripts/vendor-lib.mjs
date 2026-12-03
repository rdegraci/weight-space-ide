import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

export const BRIDGE_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const NODE_MODULES = join(BRIDGE_ROOT, 'node_modules');
export const VENDOR = join(BRIDGE_ROOT, 'vendor');
export const MANIFEST = join(VENDOR, 'MANIFEST.json');

/** Official Agent SDK packages stay on the registry (not vendored). */
export function isRegistryAgentSdk(name) {
  return name === '@anthropic-ai/claude-agent-sdk' || name.startsWith('@anthropic-ai/claude-agent-sdk-');
}

export function listTopPackages(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir)) {
    if (entry === '.bin' || entry.startsWith('.')) continue;
    const full = join(dir, entry);
    if (!statSync(full).isDirectory()) continue;
    if (entry.startsWith('@')) {
      for (const scoped of readdirSync(full)) {
        const scopedPath = join(full, scoped);
        if (!statSync(scopedPath).isDirectory()) continue;
        out.push({ name: `${entry}/${scoped}`, path: scopedPath });
      }
    } else {
      out.push({ name: entry, path: full });
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

function packageVersion(pkgPath) {
  try {
    return JSON.parse(readFileSync(join(pkgPath, 'package.json'), 'utf8')).version ?? null;
  } catch {
    return null;
  }
}

/** Copy every non-Agent-SDK package from node_modules into vendor/. */
export function syncVendorFromNodeModules({ lockfile = 'package-lock.json' } = {}) {
  if (!existsSync(NODE_MODULES)) {
    throw new Error('node_modules is missing; run npm ci --omit=optional --ignore-scripts first');
  }
  rmSync(VENDOR, { recursive: true, force: true });
  mkdirSync(VENDOR, { recursive: true });

  const kept = [];
  const skipped = [];
  for (const { name, path } of listTopPackages(NODE_MODULES)) {
    if (isRegistryAgentSdk(name)) {
      skipped.push(name);
      continue;
    }
    const dest = join(VENDOR, name);
    mkdirSync(dirname(dest), { recursive: true });
    cpSync(path, dest, { recursive: true });
    kept.push({ name, version: packageVersion(path) });
  }

  writeFileSync(MANIFEST, `${JSON.stringify({
    generated_from: 'npm ci --omit=optional --ignore-scripts',
    lockfile,
    package_count: kept.length,
    skipped_registry_packages: skipped,
    packages: kept,
  }, null, 2)}\n`);

  return { kept, skipped };
}

/** Copy vendor packages into node_modules/.
 *  merge=false (default): replace node_modules entirely.
 *  merge=true: keep existing packages (e.g. the Agent SDK) and add/overwrite from vendor.
 */
export function materializeVendor({ merge = false } = {}) {
  if (!existsSync(VENDOR) || !existsSync(MANIFEST)) {
    throw new Error('bridge/vendor is missing; restore it from git or run npm run sync-vendor');
  }
  if (!merge) {
    rmSync(NODE_MODULES, { recursive: true, force: true });
  }
  mkdirSync(NODE_MODULES, { recursive: true });

  for (const { name, path } of listTopPackages(VENDOR)) {
    const dest = join(NODE_MODULES, name);
    rmSync(dest, { recursive: true, force: true });
    mkdirSync(dirname(dest), { recursive: true });
    cpSync(path, dest, { recursive: true });
  }
}
