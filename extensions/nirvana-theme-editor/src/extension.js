// NirvanaIDE Theme Editor: create, edit, preview live, export and install color themes.
'use strict';

const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const model = require('./themeModel');
const color = require('./color');

const VIEW_TYPE = 'nirvana.themeEditor';
let panel; // single editor panel
let session; // { doc, baseLabel, savedColors, savedTokens, live }

function activate(context) {
	extContext = context;
	context.subscriptions.push(
		vscode.commands.registerCommand('nirvana.themeEditor.open', () => openEditor(context, currentThemeLabel())),
		vscode.commands.registerCommand('nirvana.themeEditor.editTheme', async () => {
			const pick = await vscode.window.showQuickPick(listThemes().map(t => ({ label: t.label, description: t.extensionId })), { placeHolder: 'Choose a theme to start from. The original is never changed.' });
			if (pick) { await openEditor(context, pick.label); }
		}),
		vscode.commands.registerCommand('nirvana.themeEditor.newFromSeed', () => newFromSeed(context)),
		vscode.commands.registerCommand('nirvana.themeEditor.import', () => importTheme(context)),
		vscode.commands.registerCommand('nirvana.themeEditor.exportCurrent', () => exportCurrent()),
	);
	// Narrow hook for Sentinel's extension-host tests: drive the editor without clicking the webview.
	return { _test: { session: () => session, send: (m) => onMessage(m), panelOpen: () => !!panel, close: () => panel && panel.dispose() } };
}

async function deactivate() { await restorePreview(); }

// ---------- theme discovery ----------

function currentThemeLabel() { return vscode.workspace.getConfiguration('workbench').get('colorTheme'); }

function listThemes() {
	const out = [];
	for (const ext of vscode.extensions.all) {
		const themes = ext.packageJSON?.contributes?.themes;
		if (!Array.isArray(themes)) { continue; }
		for (const t of themes) { out.push({ label: t.label || t.id, id: t.id || t.label, uiTheme: t.uiTheme, file: path.join(ext.extensionPath, t.path), extensionId: ext.id }); }
	}
	return out.sort((a, b) => a.label.localeCompare(b.label));
}

function readThemeFile(file, depth = 0) {
	const json = model.parseJsonc(fs.readFileSync(file, 'utf8'));
	if (json.include && depth < 5) {
		const parent = readThemeFile(path.join(path.dirname(file), json.include), depth + 1);
		return model.mergeInclude(parent, json);
	}
	return json;
}

function loadDocument(label) {
	const t = listThemes().find(x => x.label === label || x.id === label);
	if (!t) { throw new Error(`Theme "${label}" is not installed.`); }
	const json = readThemeFile(t.file);
	if (typeof json.tokenColors === 'string') { json.tokenColors = []; } // tmTheme references are not editable here
	return { doc: model.toDocument(json, { name: `${t.label} (custom)`, uiTheme: t.uiTheme }), baseLabel: t.label };
}

// ---------- commands ----------

async function newFromSeed(context) {
	const seed = await vscode.window.showInputBox({ title: 'New theme from a seed color', prompt: 'Accent color in hex, for example #7C8CFF', value: '#7C8CFF', validateInput: v => color.parseHex(v) ? undefined : 'Enter a hex color such as #7C8CFF' });
	if (!seed) { return; }
	const kind = await vscode.window.showQuickPick([{ label: 'Dark', value: 'dark' }, { label: 'Light', value: 'light' }], { title: 'Base' });
	if (!kind) { return; }
	const base = kind.value === 'light' ? 'Nirvana Light' : 'Nirvana Dark';
	const { doc } = loadDocument(listThemes().some(t => t.label === base) ? base : currentThemeLabel());
	const fresh = model.applyPalette(doc, color.paletteFromSeed(seed, kind.value));
	fresh.name = `Nirvana ${seed.toUpperCase().replace('#', '')}`;
	await openEditor(context, base, fresh);
}

async function importTheme(context) {
	const [uri] = await vscode.window.showOpenDialog({ canSelectMany: false, filters: { 'Color theme': ['json'] }, title: 'Import a color theme' }) || [];
	if (!uri) { return; }
	try {
		const json = readThemeFile(uri.fsPath);
		const doc = model.toDocument(json, { name: json.name || path.basename(uri.fsPath, '.json') });
		await openEditor(context, doc.type === 'light' ? 'Nirvana Light' : 'Nirvana Dark', doc);
	} catch (e) {
		vscode.window.showErrorMessage(`Could not import theme: ${e.message}`);
	}
}

async function exportCurrent() {
	try {
		const { doc } = loadDocument(currentThemeLabel());
		doc.name = currentThemeLabel();
		await saveJson(doc);
	} catch (e) { vscode.window.showErrorMessage(e.message); }
}

// ---------- editor panel ----------

async function openEditor(context, label, docOverride) {
	let loaded;
	try { loaded = loadDocument(label); } catch (e) { vscode.window.showErrorMessage(e.message); return; }
	await restorePreview();
	const cfg = vscode.workspace.getConfiguration();
	session = {
		doc: docOverride || loaded.doc,
		baseLabel: loaded.baseLabel,
		savedColors: cfg.inspect('workbench.colorCustomizations')?.globalValue,
		savedTokens: cfg.inspect('editor.tokenColorCustomizations')?.globalValue,
		live: vscode.workspace.getConfiguration('nirvana.themeEditor').get('livePreview', true),
	};

	if (!panel) {
		panel = vscode.window.createWebviewPanel(VIEW_TYPE, 'Theme Editor', vscode.ViewColumn.Active, {
			enableScripts: true, retainContextWhenHidden: true,
			localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'media')],
		});
		panel.iconPath = vscode.Uri.joinPath(context.extensionUri, 'media', 'icon.svg');
		panel.webview.html = html(context, panel.webview);
		panel.onDidDispose(async () => { panel = undefined; await restorePreview(); session = undefined; }, null, context.subscriptions);
		panel.webview.onDidReceiveMessage(m => onMessage(m), null, context.subscriptions);
	} else {
		post('load');
		panel.reveal();
	}
	if (session.live) { await applyPreview(); }
}

function post(type) {
	if (!panel || !session) { return; }
	panel.webview.postMessage({
		type, doc: session.doc, baseLabel: session.baseLabel, live: session.live,
		groups: model.GROUPS.map(g => ({ id: g.id, label: g.label, keys: g.keys })),
		syntax: model.SYNTAX.map(([id, label]) => ({ id, label })),
		audit: model.audit(session.doc), errors: model.validate(session.doc), minContrast: model.minContrastFor(session.doc.type),
		themes: listThemes().map(t => t.label),
	});
}

let previewTimer;
async function onMessage(m) {
	if (!session) { return; }
	switch (m.type) {
		case 'ready': post('load'); break;
		case 'setColor':
			if (m.value === null) { delete session.doc.colors[m.key]; } else { session.doc.colors[m.key] = m.value; }
			schedulePreview(); post('update'); break;
		case 'setSyntax': session.doc.syntax[m.id] = m.value; schedulePreview(); post('update'); break;
		case 'setMeta':
			if (typeof m.name === 'string') { session.doc.name = m.name; }
			if (m.themeType) { session.doc.type = m.themeType; }
			post('update'); break;
		case 'fixContrast': {
			const min = model.minContrastFor(session.doc.type);
			for (const f of model.audit(session.doc)) {
				if (f.key.startsWith('syntax.')) { const id = f.key.slice(7); session.doc.syntax[id] = color.ensureContrast(session.doc.syntax[id], session.doc.colors[f.against], f.min); }
				else { session.doc.colors[f.key] = color.ensureContrast(session.doc.colors[f.key], session.doc.colors[f.against], Math.max(f.min, min === 7 ? 7 : f.min)); }
			}
			schedulePreview(); post('update'); break;
		}
		case 'seed': session.doc = model.applyPalette(session.doc, color.paletteFromSeed(m.accent, m.base, m.accent2 || undefined)); schedulePreview(); post('update'); break;
		case 'switchBase': await openEditor(extContext, m.label); break;
		case 'toggleLive':
			session.live = !!m.value;
			await vscode.workspace.getConfiguration('nirvana.themeEditor').update('livePreview', session.live, vscode.ConfigurationTarget.Global);
			if (session.live) { await applyPreview(); } else { await restorePreview(true); }
			post('update'); break;
		case 'exportJson': await saveJson(session.doc); break;
		case 'install': await install(); break;
		case 'reset': await openEditor(extContext, session.baseLabel); break;
	}
}

function schedulePreview() {
	if (!session?.live) { return; }
	clearTimeout(previewTimer);
	previewTimer = setTimeout(() => applyPreview(), 150);
}

async function applyPreview() {
	if (!session) { return; }
	const c = model.toCustomizations(session.doc, session.baseLabel);
	const cfg = vscode.workspace.getConfiguration();
	// Preview is applied on top of the base theme. Make sure it is active.
	if (currentThemeLabel() !== session.baseLabel) { await cfg.update('workbench.colorTheme', session.baseLabel, vscode.ConfigurationTarget.Global); }
	await cfg.update('workbench.colorCustomizations', { ...(session.savedColors || {}), ...c.colors }, vscode.ConfigurationTarget.Global);
	await cfg.update('editor.tokenColorCustomizations', { ...(session.savedTokens || {}), ...c.tokens }, vscode.ConfigurationTarget.Global);
}

async function restorePreview(keepSession) {
	if (!session) { return; }
	const cfg = vscode.workspace.getConfiguration();
	await cfg.update('workbench.colorCustomizations', session.savedColors, vscode.ConfigurationTarget.Global);
	await cfg.update('editor.tokenColorCustomizations', session.savedTokens, vscode.ConfigurationTarget.Global);
	if (!keepSession) { /* session cleared by caller */ }
}

async function saveJson(doc) {
	const errors = model.validate(doc);
	if (errors.length) { vscode.window.showErrorMessage(`Fix these first: ${errors.join(' ')}`); return; }
	const uri = await vscode.window.showSaveDialog({ defaultUri: vscode.Uri.file(path.join(os.homedir(), `${model.slug(doc.name)}-color-theme.json`)), filters: { 'Color theme': ['json'] } });
	if (!uri) { return; }
	await vscode.workspace.fs.writeFile(uri, Buffer.from(JSON.stringify(model.toThemeJson(doc), null, 2)));
	vscode.window.showInformationMessage(`Exported ${path.basename(uri.fsPath)}.`);
}

async function install() {
	const doc = session.doc;
	const errors = model.validate(doc);
	if (errors.length) { vscode.window.showErrorMessage(`Fix these first: ${errors.join(' ')}`); return; }
	const audit = model.audit(doc);
	if (audit.length) {
		const go = await vscode.window.showWarningMessage(`${audit.length} color pair(s) are below the contrast target. Install anyway?`, { modal: true }, 'Install anyway', 'Fix automatically');
		if (go === 'Fix automatically') { await onMessage({ type: 'fixContrast' }); }
		else if (go !== 'Install anyway') { return; }
	}
	const { fileName, buffer, id } = model.toVsix(doc);
	const file = path.join(os.tmpdir(), `${crypto.randomBytes(4).toString('hex')}-${fileName}`);
	fs.writeFileSync(file, buffer);
	try {
		await vscode.commands.executeCommand('workbench.extensions.installExtension', vscode.Uri.file(file));
		await restorePreview();
		session.live = false;
		await waitForTheme(doc.name);
		await vscode.workspace.getConfiguration('workbench').update('colorTheme', doc.name, vscode.ConfigurationTarget.Global);
		vscode.window.showInformationMessage(`Installed and applied "${doc.name}" (${id}). It now appears in the theme picker.`);
		post('update');
	} catch (e) {
		vscode.window.showErrorMessage(`Install failed: ${e.message}`);
	} finally {
		fs.rm(file, { force: true }, () => { });
	}
}

function waitForTheme(label, ms = 5000) {
	return new Promise(resolve => {
		if (listThemes().some(t => t.label === label)) { return resolve(true); }
		const sub = vscode.extensions.onDidChange(() => { if (listThemes().some(t => t.label === label)) { sub.dispose(); resolve(true); } });
		setTimeout(() => { sub.dispose(); resolve(false); }, ms);
	});
}

let extContext;
function html(context, webview) {
	const nonce = crypto.randomBytes(16).toString('base64');
	const media = (f) => webview.asWebviewUri(vscode.Uri.joinPath(context.extensionUri, 'media', f));
	return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}'; img-src ${webview.cspSource} data:;">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link href="${media('editor.css')}" rel="stylesheet"><title>Theme Editor</title></head>
<body><div id="app" aria-live="polite">Loading…</div>
<script nonce="${nonce}" src="${media('editor.js')}"></script></body></html>`;
}

module.exports = { activate, deactivate };
