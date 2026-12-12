#!/usr/bin/env node
// Deep-merge NirvanaIDE's product.json overrides into upstream's product.json.
// Arrays are replaced, objects merged. Microsoft-only service keys are removed.
import { readFileSync, writeFileSync } from 'node:fs';

const [, , upstreamPath, overridesPath] = process.argv;
if (!upstreamPath || !overridesPath) {
  console.error('usage: merge-product.mjs <vscode/product.json> <nirvana product.json>');
  process.exit(2);
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function merge(base, over) {
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) {
    out[k] = isObj(v) && isObj(base[k]) ? merge(base[k], v) : v;
  }
  return out;
}

// Keys that point at Microsoft-operated services. A fork must not call them.
// Note: `defaultChatAgent` stays; the workbench dereferences it in ~135 places. Its UI is hidden
// by patch 0002 (chat.disableAIFeatures defaults to true) until Nirvana AI replaces it in 1.2.
const FORBIDDEN = [
  'voiceWsUrl', 'aiConfig', 'msftInternalDomains', 'sendASmile', 'configurationSync.store',
  'experimentsUrl', 'extensionRecommendations', 'gitHubEntitlement',
];

const upstream = JSON.parse(readFileSync(upstreamPath, 'utf8'));
const overrides = JSON.parse(readFileSync(overridesPath, 'utf8'));
const merged = merge(upstream, overrides);
const removed = FORBIDDEN.filter((k) => k in merged);
for (const k of removed) delete merged[k];

writeFileSync(upstreamPath, JSON.stringify(merged, null, '\t') + '\n');
console.log(`[merge-product] merged ${Object.keys(overrides).length} keys; removed: ${removed.join(', ') || 'none'}`);
