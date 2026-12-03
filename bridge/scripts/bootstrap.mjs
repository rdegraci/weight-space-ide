#!/usr/bin/env node
/** Install the bridge runtime tree without fetching transitive npm packages.
 *
 *  1. Fetch only @anthropic-ai/claude-agent-sdk into a fresh node_modules
 *     (omit optional platform binaries; ignore scripts; do not auto-install peers)
 *  2. Copy bridge/vendor packages into node_modules (fills peers and transitive deps)
 *
 *  Lifecycle scripts are never run.
 */
import { spawnSync } from 'child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'fs';
import { join } from 'path';
import { BRIDGE_ROOT, materializeVendor, NODE_MODULES } from './vendor-lib.mjs';

const pkg = JSON.parse(readFileSync(join(BRIDGE_ROOT, 'package.json'), 'utf8'));
const sdkVersion = pkg.dependencies?.['@anthropic-ai/claude-agent-sdk'];
if (!sdkVersion) {
  console.error('package.json is missing @anthropic-ai/claude-agent-sdk');
  process.exit(1);
}

rmSync(NODE_MODULES, { recursive: true, force: true });
mkdirSync(NODE_MODULES, { recursive: true });

const spec = `@anthropic-ai/claude-agent-sdk@${sdkVersion}`;
console.log(`Installing ${spec} from the registry (optional platform packages omitted) …`);
const npm = spawnSync(
  'npm',
  [
    'install',
    spec,
    '--omit=optional',
    '--ignore-scripts',
    '--legacy-peer-deps',
    '--no-save',
    '--no-package-lock',
    '--no-audit',
    '--no-fund',
    '--cache', join(BRIDGE_ROOT, '.npm-cache'),
  ],
  { cwd: BRIDGE_ROOT, stdio: 'inherit', env: process.env },
);
if (npm.status !== 0) {
  process.exit(npm.status ?? 1);
}

const sdkPkg = join(NODE_MODULES, '@anthropic-ai', 'claude-agent-sdk', 'package.json');
if (!existsSync(sdkPkg)) {
  console.error('Agent SDK package.json is missing after npm install');
  process.exit(1);
}

console.log('Copying vendor/ into node_modules/ (keeping the Agent SDK) …');
materializeVendor({ merge: true });

const peer = join(NODE_MODULES, '@anthropic-ai', 'sdk', 'package.json');
if (!existsSync(peer)) {
  console.error('Vendored @anthropic-ai/sdk is missing from node_modules after merge');
  process.exit(1);
}
if (!existsSync(sdkPkg)) {
  console.error('Agent SDK was overwritten or removed while merging vendor/');
  process.exit(1);
}
console.log('Bridge bootstrap complete.');
