// Unit tests for the Theme Editor's logic (no VS Code needed).  Run: node --test
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const color = require('../src/color');
const model = require('../src/themeModel');
const { crc32 } = require('../src/zip');

const THEMES = path.join(__dirname, '..', '..', 'nirvana-themes', 'themes');
const load = (f) => model.toDocument(model.parseJsonc(fs.readFileSync(path.join(THEMES, f), 'utf8')), { name: 'Test Theme' });

test('color: parse and format hex forms', () => {
	assert.deepEqual(color.parseHex('#abc'), { r: 170, g: 187, b: 204, a: 1 });
	assert.equal(color.parseHex('#11223380').a.toFixed(2), '0.50');
	assert.equal(color.parseHex('red'), null);
	assert.equal(color.toHex({ r: 255, g: 0, b: 16 }), '#FF0010');
});

test('color: WCAG contrast reference values', () => {
	assert.equal(color.contrast('#000000', '#FFFFFF').toFixed(1), '21.0');
	assert.equal(color.contrast('#777777', '#FFFFFF').toFixed(2), '4.48');
	assert.equal(color.contrast('#FFFFFF', '#FFFFFF').toFixed(1), '1.0');
});

test('color: ensureContrast reaches the target', () => {
	const fixed = color.ensureContrast('#444444', '#1E1E1E', 4.5);
	assert.ok(color.contrast(fixed, '#1E1E1E') >= 4.5);
	const fixedLight = color.ensureContrast('#BBBBBB', '#FFFFFF', 7);
	assert.ok(color.contrast(fixedLight, '#FFFFFF') >= 7);
});

test('color: seed palettes are readable in dark and light', () => {
	for (const seed of ['#7C8CFF', '#FF5A5F', '#00A86B', '#FFD400']) {
		for (const type of ['dark', 'light']) {
			const p = color.paletteFromSeed(seed, type);
			assert.ok(color.contrast(p.fg, p.bg) >= 7, `${seed} ${type} fg`);
			assert.ok(color.contrast(p.fgMuted, p.bg) >= 4.5, `${seed} ${type} muted`);
			assert.ok(color.contrast(p.accent, p.bg) >= 4.5, `${seed} ${type} accent`);
		}
	}
});

test('jsonc: comments and trailing commas', () => {
	assert.deepEqual(model.parseJsonc('{ // c\n "a": "//x", /* b */ "b": [1,2,], }'), { a: '//x', b: [1, 2] });
});

test('model: loads every Nirvana theme and finds syntax colors', () => {
	for (const f of fs.readdirSync(THEMES)) {
		const doc = load(f);
		assert.ok(doc.colors['editor.background'], f);
		assert.ok(Object.keys(doc.syntax).length >= 10, `${f} syntax ${Object.keys(doc.syntax).length}`);
		assert.deepEqual(model.validate(doc), [], f);
		assert.deepEqual(model.audit(doc), [], `${f} audit`);
	}
});

test('model: theme JSON round-trips edits', () => {
	const doc = load('nirvana-dark-color-theme.json');
	doc.colors['editor.background'] = '#101010';
	doc.syntax.keyword = '#FF00FF';
	const json = model.toThemeJson(doc);
	assert.equal(json.colors['editor.background'], '#101010');
	const kw = json.tokenColors.filter(t => [].concat(t.scope).includes('keyword'));
	assert.equal(kw.length, 1, 'keyword scope owned by exactly one rule');
	assert.equal(kw[0].settings.foreground, '#FF00FF');
	const again = model.toDocument(json, { name: doc.name });
	assert.equal(again.syntax.keyword, '#FF00FF');
});

test('model: audit flags low contrast and fix-up clears it', () => {
	const doc = load('nirvana-dark-color-theme.json');
	doc.colors['editor.foreground'] = '#2A2C33';
	doc.syntax.string = '#202020';
	const findings = model.audit(doc);
	assert.ok(findings.some(f => f.key === 'editor.foreground'));
	assert.ok(findings.some(f => f.key === 'syntax.string'));
	for (const f of findings) {
		if (f.key.startsWith('syntax.')) { const id = f.key.slice(7); doc.syntax[id] = color.ensureContrast(doc.syntax[id], doc.colors[f.against], f.min); }
		else { doc.colors[f.key] = color.ensureContrast(doc.colors[f.key], doc.colors[f.against], f.min); }
	}
	assert.deepEqual(model.audit(doc), []);
});

test('model: applyPalette keeps everything readable', () => {
	for (const [file, type] of [['nirvana-dark-color-theme.json', 'dark'], ['nirvana-light-color-theme.json', 'light']]) {
		const doc = model.applyPalette(load(file), color.paletteFromSeed('#E8590C', type));
		assert.deepEqual(model.audit(doc), [], `${type}: ${JSON.stringify(model.audit(doc))}`);
	}
});

test('model: validation rejects bad input', () => {
	const doc = load('nirvana-dark-color-theme.json');
	doc.name = '<script>';
	doc.colors['editor.background'] = 'blue';
	const errs = model.validate(doc);
	assert.equal(errs.length, 2);
});

test('model: live-preview customizations are scoped to the base theme', () => {
	const doc = load('nirvana-dark-color-theme.json');
	const c = model.toCustomizations(doc, 'Nirvana Dark');
	assert.deepEqual(Object.keys(c.colors), ['[Nirvana Dark]']);
	assert.ok(c.tokens['[Nirvana Dark]'].textMateRules.length >= 10);
});

test('zip: crc32 reference value', () => {
	assert.equal(crc32(Buffer.from('123456789')).toString(16), 'cbf43926');
});

test('vsix: valid zip with manifest, package.json and theme', () => {
	const doc = load('nirvana-dark-color-theme.json');
	doc.name = 'Ocean Night';
	const { fileName, buffer, id } = model.toVsix(doc);
	assert.equal(fileName, 'local.ocean-night-theme-1.0.0.vsix');
	assert.equal(id, 'local.ocean-night-theme');
	const tmp = path.join(os.tmpdir(), fileName);
	fs.writeFileSync(tmp, buffer);
	const out = execFileSync('python3', ['-I', '-c', `
import json, zipfile, sys
z = zipfile.ZipFile(sys.argv[1])
assert z.testzip() is None
names = z.namelist()
pkg = json.loads(z.read('extension/package.json'))
theme = json.loads(z.read('extension/themes/ocean-night-color-theme.json'))
print(json.dumps({'names': names, 'label': pkg['contributes']['themes'][0]['label'], 'ui': pkg['contributes']['themes'][0]['uiTheme'], 'theme': theme['name']}))
`, tmp]).toString();
	const r = JSON.parse(out);
	assert.deepEqual(r.names.sort(), ['[Content_Types].xml', 'extension.vsixmanifest', 'extension/package.json', 'extension/themes/ocean-night-color-theme.json'].sort());
	assert.equal(r.label, 'Ocean Night');
	assert.equal(r.ui, 'vs-dark');
	assert.equal(r.theme, 'Ocean Night');
	fs.rmSync(tmp);
});
