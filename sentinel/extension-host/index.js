// Sentinel: extension-host integration suite. Runs INSIDE a NirvanaIDE build via
// `node sentinel/run-extension-tests.mjs` (which uses @vscode/test-electron with the built binary).
// No test framework: each check throws on failure; the runner exits non-zero.
'use strict';
const vscode = require('vscode');
const assert = require('assert');

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 8000, step = 100) {
	const end = Date.now() + ms;
	while (Date.now() < end) { const v = await fn(); if (v) { return v; } await sleep(step); }
	throw new Error('timed out waiting for condition: ' + fn.toString().slice(0, 120));
}

const checks = [];
const check = (name, fn) => checks.push({ name, fn });

check('product identity is NirvanaIDE', async () => {
	assert.strictEqual(vscode.env.appName, 'NirvanaIDE');
	assert.strictEqual(vscode.env.uriScheme, 'nirvana-ide');
});

check('telemetry is off by default', async () => {
	const v = vscode.workspace.getConfiguration('telemetry').inspect('telemetryLevel');
	assert.strictEqual(v.defaultValue, 'off');
	assert.strictEqual(vscode.env.isTelemetryEnabled, false);
});

check('inherited Copilot AI is hidden by default', async () => {
	const v = vscode.workspace.getConfiguration('chat').inspect('disableAIFeatures');
	assert.strictEqual(v.defaultValue, true);
});

check('built-in Nirvana themes are installed and Nirvana Dark is the default', async () => {
	const ext = vscode.extensions.getExtension('nirvana.nirvana-themes');
	assert.ok(ext, 'nirvana-themes missing');
	const labels = ext.packageJSON.contributes.themes.map(t => t.label);
	assert.deepStrictEqual(labels.sort(), ['Nirvana Dark', 'Nirvana Dim', 'Nirvana High Contrast Dark', 'Nirvana High Contrast Light', 'Nirvana Light']);
	assert.strictEqual(vscode.workspace.getConfiguration('workbench').inspect('colorTheme').defaultValue, 'Nirvana Dark');
});

check('every Nirvana theme can be applied', async () => {
	const cfg = vscode.workspace.getConfiguration('workbench');
	for (const label of ['Nirvana Light', 'Nirvana Dim', 'Nirvana High Contrast Dark', 'Nirvana High Contrast Light', 'Nirvana Dark']) {
		await cfg.update('colorTheme', label, vscode.ConfigurationTarget.Global);
		await until(() => vscode.workspace.getConfiguration('workbench').get('colorTheme') === label);
	}
	await until(() => vscode.window.activeColorTheme.kind === vscode.ColorThemeKind.Dark);
});

check('Theme Editor commands are registered', async () => {
	const all = await vscode.commands.getCommands(true);
	for (const c of ['nirvana.themeEditor.open', 'nirvana.themeEditor.editTheme', 'nirvana.themeEditor.newFromSeed', 'nirvana.themeEditor.import', 'nirvana.themeEditor.exportCurrent']) {
		assert.ok(all.includes(c), `missing command ${c}`);
	}
});

let api;
check('Theme Editor opens on the current theme with live preview', async () => {
	const ext = vscode.extensions.getExtension('nirvana.nirvana-theme-editor');
	api = (await ext.activate())._test;
	await vscode.commands.executeCommand('nirvana.themeEditor.open');
	await until(() => api.panelOpen());
	assert.strictEqual(api.session().baseLabel, 'Nirvana Dark');
	await until(() => {
		const cc = vscode.workspace.getConfiguration('workbench').get('colorCustomizations') || {};
		return cc['[Nirvana Dark]'] && cc['[Nirvana Dark]']['editor.background'];
	});
});

check('editing a color updates the live preview', async () => {
	await api.send({ type: 'setColor', key: 'editor.background', value: '#0F1320' });
	await until(() => ((vscode.workspace.getConfiguration('workbench').get('colorCustomizations') || {})['[Nirvana Dark]'] || {})['editor.background'] === '#0F1320');
});

check('seed palette keeps contrast clean', async () => {
	await api.send({ type: 'seed', accent: '#E8590C', base: 'dark' });
	const model = require(vscode.extensions.getExtension('nirvana.nirvana-theme-editor').extensionPath + '/src/themeModel.js');
	assert.deepStrictEqual(model.audit(api.session().doc), []);
});

check('save and install registers a new selectable theme', async () => {
	await api.send({ type: 'setMeta', name: 'Sentinel Ocean' });
	await api.send({ type: 'install' });
	await until(() => vscode.extensions.all.some(e => (e.packageJSON.contributes?.themes || []).some(t => t.label === 'Sentinel Ocean')), 20000);
	await until(() => vscode.workspace.getConfiguration('workbench').get('colorTheme') === 'Sentinel Ocean', 10000);
});

check('closing the editor restores the user\'s own customizations', async () => {
	api.close();
	await until(() => !api.panelOpen());
	await until(() => {
		const cc = vscode.workspace.getConfiguration('workbench').inspect('colorCustomizations').globalValue;
		return cc === undefined || !cc['[Nirvana Dark]'];
	});
});

async function run() {
	const failures = [];
	for (const { name, fn } of checks) {
		const t = Date.now();
		try { await fn(); console.log(`  ok   ${name} (${Date.now() - t} ms)`); }
		catch (e) { failures.push(name); console.error(`  FAIL ${name}\n       ${e && e.stack || e}`); }
	}
	console.log(`\n${checks.length - failures.length}/${checks.length} passed`);
	if (failures.length) { throw new Error(`${failures.length} Sentinel check(s) failed`); }
}

module.exports = { run };
