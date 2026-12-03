#!/usr/bin/env node
/** Refresh bridge/vendor from a lockfile-faithful node_modules tree.
 *
 *  cd bridge
 *  rm -rf node_modules
 *  npm ci --omit=optional --ignore-scripts
 *  npm run sync-vendor
 */
import { syncVendorFromNodeModules } from './vendor-lib.mjs';

const { kept, skipped } = syncVendorFromNodeModules();
console.log(`Wrote vendor/ with ${kept.length} packages.`);
console.log(`Left on registry (not copied): ${skipped.join(', ') || '(none)'}`);
