// Theme documents: load, edit, validate, package. No `vscode` import, so it is unit-testable.
'use strict';

const { parseHex, contrast } = require('./color');
const { createZip } = require('./zip');

/** Color keys the editor shows first, grouped, each with the background it is read against. */
const GROUPS = [
	{ id: 'editor', label: 'Editor', keys: [
		['editor.background', null], ['editor.foreground', 'editor.background'],
		['editorLineNumber.foreground', 'editor.background'], ['editorLineNumber.activeForeground', 'editor.background'],
		['editorCursor.foreground', 'editor.background', 'ui'], ['editor.selectionBackground', null],
		['editor.lineHighlightBackground', null], ['editor.findMatchBackground', null],
		['editorIndentGuide.background1', null], ['editorWidget.background', null], ['editorGhostText.foreground', 'editor.background'],
		['editorError.foreground', 'editor.background'], ['editorWarning.foreground', 'editor.background'], ['editorInfo.foreground', 'editor.background'],
	] },
	{ id: 'workbench', label: 'Workbench', keys: [
		['foreground', 'sideBar.background'], ['descriptionForeground', 'sideBar.background'], ['focusBorder', null],
		['activityBar.background', null], ['activityBar.foreground', 'activityBar.background'], ['activityBar.activeBorder', null],
		['sideBar.background', null], ['sideBar.foreground', 'sideBar.background'], ['sideBar.border', null],
		['titleBar.activeBackground', null], ['titleBar.activeForeground', 'titleBar.activeBackground'],
		['statusBar.background', null], ['statusBar.foreground', 'statusBar.background'],
		['tab.activeBackground', null], ['tab.activeForeground', 'tab.activeBackground'], ['tab.inactiveBackground', null], ['tab.inactiveForeground', 'tab.inactiveBackground'], ['tab.activeBorderTop', null],
		['panel.background', null], ['panel.border', null], ['terminal.background', null], ['terminal.foreground', 'terminal.background'],
		['list.activeSelectionBackground', null], ['list.hoverBackground', null], ['list.highlightForeground', 'sideBar.background'],
	] },
	{ id: 'controls', label: 'Buttons and inputs', keys: [
		['button.background', null], ['button.foreground', 'button.background'], ['button.hoverBackground', null],
		['input.background', null], ['input.foreground', 'input.background'], ['input.border', null],
		['badge.background', null], ['badge.foreground', 'badge.background'], ['progressBar.background', null],
		['textLink.foreground', 'editor.background'],
	] },
	{ id: 'git', label: 'Source control', keys: [
		['gitDecoration.addedResourceForeground', 'sideBar.background'], ['gitDecoration.modifiedResourceForeground', 'sideBar.background'],
		['gitDecoration.deletedResourceForeground', 'sideBar.background'], ['diffEditor.insertedTextBackground', null], ['diffEditor.removedTextBackground', null],
	] },
];

/** Syntax categories editable as single colors; each maps to TextMate scopes. */
const SYNTAX = [
	['comment', 'Comments', ['comment', 'punctuation.definition.comment']],
	['keyword', 'Keywords', ['keyword', 'storage.type', 'storage.modifier', 'keyword.control']],
	['string', 'Strings', ['string', 'string.quoted', 'string.template']],
	['number', 'Numbers', ['constant.numeric']],
	['constant', 'Constants', ['constant.language', 'constant.other', 'variable.other.constant']],
	['function', 'Functions', ['entity.name.function', 'support.function', 'meta.function-call']],
	['type', 'Types and classes', ['entity.name.type', 'entity.name.class', 'support.type', 'support.class']],
	['variable', 'Variables', ['variable', 'variable.parameter']],
	['tag', 'Tags', ['entity.name.tag']],
	['attribute', 'Attributes and annotations', ['entity.other.attribute-name', 'meta.decorator', 'storage.type.annotation']],
	['operator', 'Operators', ['keyword.operator', 'punctuation.accessor']],
];

function minContrastFor(type) { return type === 'hc' || type === 'hcLight' ? 7 : 4.5; }

/** Strip // and /* *\/ comments and trailing commas: theme files are JSONC. */
function parseJsonc(text) {
	let out = '', inStr = false, i = 0;
	while (i < text.length) {
		const ch = text[i], nx = text[i + 1];
		if (inStr) { out += ch; if (ch === '\\') { out += nx; i += 2; continue; } if (ch === '"') { inStr = false; } i++; continue; }
		if (ch === '"') { inStr = true; out += ch; i++; continue; }
		if (ch === '/' && nx === '/') { while (i < text.length && text[i] !== '\n') { i++; } continue; }
		if (ch === '/' && nx === '*') { i += 2; while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) { i++; } i += 2; continue; }
		out += ch; i++;
	}
	return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'));
}

/** Normalize a theme JSON (with includes already merged) into an editable document. */
function toDocument(themeJson, { name, uiTheme }) {
	const type = themeJson.type || (uiTheme === 'vs' ? 'light' : uiTheme === 'hc-black' ? 'hc' : uiTheme === 'hc-light' ? 'hcLight' : 'dark');
	const colors = { ...(themeJson.colors || {}) };
	const syntax = {};
	const tokenColors = Array.isArray(themeJson.tokenColors) ? themeJson.tokenColors : [];
	for (const [id, , scopes] of SYNTAX) {
		const hit = tokenColors.find(t => t.settings && t.settings.foreground && [].concat(t.scope || []).some(s => scopes.includes(s)));
		if (hit) { syntax[id] = hit.settings.foreground; }
	}
	return { name, type, colors, syntax, tokenColors, semanticTokenColors: themeJson.semanticTokenColors || {} };
}

/** Merge an `include`d parent theme under a child theme. */
function mergeInclude(parent, child) {
	return {
		...parent, ...child,
		colors: { ...(parent.colors || {}), ...(child.colors || {}) },
		tokenColors: [...(parent.tokenColors || []), ...(child.tokenColors || [])],
		semanticTokenColors: { ...(parent.semanticTokenColors || {}), ...(child.semanticTokenColors || {}) },
	};
}

/** Build a standalone VS Code color theme JSON from a document. */
function toThemeJson(doc) {
	const overrides = SYNTAX.filter(([id]) => doc.syntax[id]).map(([id, , scopes]) => ({ name: id, scope: scopes, settings: { foreground: doc.syntax[id], ...(id === 'comment' ? { fontStyle: 'italic' } : {}) } }));
	const owned = new Set(SYNTAX.flatMap(([, , s]) => s));
	const kept = (doc.tokenColors || []).filter(t => ![].concat(t.scope || []).some(s => owned.has(s)));
	return {
		$schema: 'vscode://schemas/color-theme',
		name: doc.name,
		type: doc.type,
		semanticHighlighting: true,
		colors: doc.colors,
		tokenColors: [...kept, ...overrides],
		semanticTokenColors: doc.semanticTokenColors,
	};
}

/** Settings payloads that preview the document live on top of a base theme. */
function toCustomizations(doc, baseThemeLabel) {
	const key = `[${baseThemeLabel}]`;
	return {
		colors: { [key]: { ...doc.colors } },
		tokens: { [key]: { textMateRules: toThemeJson(doc).tokenColors.filter(t => t.name && SYNTAX.some(([id]) => id === t.name)) } },
	};
}

/** Contrast findings for every foreground key that declares a background. */
function audit(doc) {
	const min = minContrastFor(doc.type);
	const findings = [];
	const bgOf = (k) => doc.colors[k];
	for (const g of GROUPS) {
		for (const [key, against, kind] of g.keys) {
			if (!against) { continue; }
			const fg = doc.colors[key], bg = bgOf(against);
			if (!parseHex(fg) || !parseHex(bg)) { continue; }
			const need = kind === 'ui' ? (min >= 7 ? 4.5 : 3) : min; // WCAG 1.4.11 for non-text
			const ratio = contrast(fg, bg);
			if (ratio < need) { findings.push({ key, against, ratio: +ratio.toFixed(2), min: need }); }
		}
	}
	const editorBg = doc.colors['editor.background'];
	if (parseHex(editorBg)) {
		for (const [id, label] of SYNTAX) {
			const fg = doc.syntax[id];
			if (!parseHex(fg)) { continue; }
			const need = id === 'comment' && min < 7 ? 3 : min;
			const ratio = contrast(fg, editorBg);
			if (ratio < need) { findings.push({ key: `syntax.${id}`, label, against: 'editor.background', ratio: +ratio.toFixed(2), min: need }); }
		}
	}
	return findings;
}

function validate(doc) {
	const errors = [];
	if (!doc.name || !/^[\w .\-()]{1,60}$/.test(doc.name)) { errors.push('Name must be 1–60 letters, digits, spaces, dots, dashes or brackets.'); }
	if (!['dark', 'light', 'hc', 'hcLight'].includes(doc.type)) { errors.push(`Unknown theme type "${doc.type}".`); }
	for (const [k, v] of Object.entries(doc.colors)) { if (v !== null && !parseHex(v)) { errors.push(`${k}: "${v}" is not a hex color.`); } }
	for (const [k, v] of Object.entries(doc.syntax)) { if (v && !parseHex(v)) { errors.push(`syntax.${k}: "${v}" is not a hex color.`); } }
	return errors;
}

/** Re-color a document from a seed palette (see color.paletteFromSeed). Syntax colors are kept but contrast-corrected. */
function applyPalette(doc, p) {
	const { ensureContrast } = require('./color');
	const onAccent = p.type === 'light' ? '#FFFFFF' : '#0B0D12';
	const set = {
		'editor.background': p.bg, 'editor.foreground': p.fg, 'foreground': p.fg, 'descriptionForeground': p.fgMuted,
		'editorLineNumber.foreground': p.fgMuted, 'editorLineNumber.activeForeground': p.fg, 'editorCursor.foreground': p.accent2,
		'editor.selectionBackground': p.accent + '40', 'editor.lineHighlightBackground': p.bgRaised, 'editorWidget.background': p.bgRaised,
		'focusBorder': p.accent, 'activityBar.background': p.bgAlt, 'activityBar.foreground': p.fg, 'activityBar.activeBorder': p.accent,
		'sideBar.background': p.bgAlt, 'sideBar.foreground': p.fg, 'sideBar.border': p.border,
		'titleBar.activeBackground': p.bgAlt, 'titleBar.activeForeground': p.fg, 'statusBar.background': p.bgAlt, 'statusBar.foreground': p.fgMuted,
		'tab.activeBackground': p.bg, 'tab.activeForeground': p.fg, 'tab.inactiveBackground': p.bgAlt, 'tab.inactiveForeground': p.fgMuted, 'tab.activeBorderTop': p.accent,
		'panel.background': p.bgAlt, 'panel.border': p.border, 'terminal.background': p.bgAlt, 'terminal.foreground': p.fg,
		'list.activeSelectionBackground': p.accent + '33', 'list.highlightForeground': p.accent2,
		'button.background': p.accent, 'button.foreground': onAccent, 'button.hoverBackground': p.accent2,
		'badge.background': p.accent, 'badge.foreground': onAccent, 'progressBar.background': p.accent2,
		'input.background': p.bg, 'input.foreground': p.fg, 'input.border': p.border, 'textLink.foreground': p.accent,
	};
	const colors = { ...doc.colors, ...set };
	const target = minContrastFor(p.type);
	const syntax = {};
	for (const [id, v] of Object.entries(doc.syntax)) { syntax[id] = ensureContrast(v, p.bg, id === 'comment' && target < 7 ? 3 : target); }
	const out = { ...doc, type: p.type, colors, syntax };
	for (const f of audit(out)) { if (!f.key.startsWith('syntax.')) { out.colors[f.key] = ensureContrast(out.colors[f.key], out.colors[f.against], f.min); } }
	return out;
}

function slug(name) { return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'theme'; }

function uiThemeOf(type) { return { dark: 'vs-dark', light: 'vs', hc: 'hc-black', hcLight: 'hc-light' }[type]; }

/** Package a document as an installable .vsix (a theme extension). Returns { fileName, buffer, id }. */
function toVsix(doc, { publisher = 'local', version = '1.0.0' } = {}) {
	const name = `${slug(doc.name)}-theme`;
	const themeFile = `themes/${slug(doc.name)}-color-theme.json`;
	const pkg = {
		name, displayName: doc.name, description: `${doc.name}: a color theme made with the NirvanaIDE Theme Editor.`,
		version, publisher, license: 'UNLICENSED', engines: { vscode: '^1.90.0' }, categories: ['Themes'],
		contributes: { themes: [{ id: doc.name, label: doc.name, uiTheme: uiThemeOf(doc.type), path: `./${themeFile}` }] },
	};
	const manifest = `<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011">
  <Metadata>
    <Identity Language="en-US" Id="${name}" Version="${version}" Publisher="${publisher}" />
    <DisplayName>${escapeXml(doc.name)}</DisplayName>
    <Description xml:space="preserve">${escapeXml(pkg.description)}</Description>
    <Categories>Themes</Categories>
    <Properties>
      <Property Id="Microsoft.VisualStudio.Code.Engine" Value="${pkg.engines.vscode}" />
      <Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="ui,workspace" />
    </Properties>
  </Metadata>
  <Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation>
  <Dependencies/>
  <Assets><Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true" /></Assets>
</PackageManifest>
`;
	const contentTypes = `<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension=".json" ContentType="application/json"/><Default Extension=".vsixmanifest" ContentType="text/xml"/></Types>
`;
	const buffer = createZip([
		{ name: '[Content_Types].xml', data: contentTypes },
		{ name: 'extension.vsixmanifest', data: manifest },
		{ name: 'extension/package.json', data: JSON.stringify(pkg, null, 2) },
		{ name: `extension/${themeFile}`, data: JSON.stringify(toThemeJson(doc), null, 2) },
	]);
	return { fileName: `${publisher}.${name}-${version}.vsix`, buffer, id: `${publisher}.${name}` };
}

function escapeXml(s) { return String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c])); }

module.exports = { GROUPS, SYNTAX, parseJsonc, toDocument, mergeInclude, toThemeJson, toCustomizations, audit, validate, toVsix, applyPalette, slug, uiThemeOf, minContrastFor };
