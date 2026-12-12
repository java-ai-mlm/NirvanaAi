#!/usr/bin/env node
// Runs the extension-host suite inside a built NirvanaIDE.
// Usage: NIRVANA_BIN=<path to built executable> node sentinel/run-extension-tests.mjs
import { runTests } from '@vscode/test-electron';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const bin = process.env.NIRVANA_BIN;
if (!bin) { console.error('Set NIRVANA_BIN to the built NirvanaIDE executable.'); process.exit(2); }

const userData = mkdtempSync(join(tmpdir(), 'nirvana-sentinel-'));
try {
	await runTests({
		vscodeExecutablePath: resolve(bin),
		// Built-in extensions are already in the build; the dev path below is only a harmless anchor.
		extensionDevelopmentPath: resolve(here, 'extension-host'),
		extensionTestsPath: resolve(here, 'extension-host', 'index.js'),
		launchArgs: ['--user-data-dir', join(userData, 'user'), '--extensions-dir', join(userData, 'ext'), '--disable-workspace-trust', '--skip-welcome', '--skip-release-notes'],
	});
	console.log('Sentinel extension-host suite: PASS');
} catch (e) {
	console.error('Sentinel extension-host suite: FAIL', e?.message ?? e);
	process.exit(1);
}
