// WCAG contrast gate for every built-in Nirvana theme.  Run: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { contrast } = require('../../nirvana-theme-editor/src/color.js');
const model = require('../../nirvana-theme-editor/src/themeModel.js');
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'themes');
const pkg = JSON.parse(readFileSync(join(dir, '..', 'package.json'), 'utf8'));

for (const file of readdirSync(dir)) {
	const theme = JSON.parse(readFileSync(join(dir, file), 'utf8'));
	const hc = theme.type.startsWith('hc');
	const body = hc ? 7 : 4.5;
	const c = theme.colors;
	const bg = c['editor.background'];

	test(`${theme.name}: passes the Theme Editor audit (every text/background pair)`, () => {
		const doc = model.toDocument(theme, { name: theme.name });
		assert.deepEqual(model.audit(doc), []);
	});

	test(`${theme.name}: contributed in package.json`, () => {
		assert.ok(pkg.contributes.themes.some(t => t.path.endsWith(file)));
	});

	test(`${theme.name}: editor text ≥ ${body}:1`, () => {
		assert.ok(contrast(c['editor.foreground'], bg) >= body, `editor.foreground ${contrast(c['editor.foreground'], bg).toFixed(2)}`);
	});

	test(`${theme.name}: secondary text ≥ 4.5:1 on side bar`, () => {
		assert.ok(contrast(c['descriptionForeground'], c['sideBar.background']) >= 4.5);
		assert.ok(contrast(c['statusBar.foreground'], c['statusBar.background']) >= 4.5);
	});

	test(`${theme.name}: buttons and badges ≥ 4.5:1`, () => {
		assert.ok(contrast(c['button.foreground'], c['button.background']) >= 4.5, 'button');
		assert.ok(contrast(c['badge.foreground'], c['badge.background']) >= 4.5, 'badge');
	});

	test(`${theme.name}: syntax colors ≥ ${body}:1 (comments ≥ ${hc ? 7 : 3}:1)`, () => {
		for (const t of theme.tokenColors) {
			const fg = t.settings.foreground;
			if (!fg) { continue; }
			const isComment = [].concat(t.scope).includes('comment');
			const min = isComment ? (hc ? 7 : 3) : body;
			const r = contrast(fg, bg);
			assert.ok(r >= min, `${[].concat(t.scope)[0]} ${fg} = ${r.toFixed(2)}:1 < ${min}`);
		}
	});
}
