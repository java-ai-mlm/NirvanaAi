// Sentinel UI smoke: drives the packaged NirvanaIDE app through Playwright's Electron support.
// Usage: NIRVANA_BIN=<built executable> npx playwright test -c sentinel/ui
import { test, expect, _electron as electron } from '@playwright/test';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const bin = process.env.NIRVANA_BIN;
let app, win;

test.beforeAll(async () => {
	test.skip(!bin, 'NIRVANA_BIN not set');
	const dir = mkdtempSync(join(tmpdir(), 'nirvana-ui-'));
	const ws = join(dir, 'workspace');
	mkdirSync(ws);
	writeFileSync(join(ws, 'Hello.java'), 'public class Hello {\n  public static void main(String[] a) { System.out.println("hi"); }\n}\n');
	app = await electron.launch({
		executablePath: bin,
		args: [ws, '--user-data-dir', join(dir, 'user'), '--extensions-dir', join(dir, 'ext'), '--skip-welcome', '--skip-release-notes', '--disable-workspace-trust', '--no-sandbox'],
	});
	win = await app.firstWindow();
	await win.waitForSelector('.monaco-workbench', { timeout: 60_000 });
});

test.afterAll(async () => { await app?.close(); });

// Quick Open (Ctrl/Cmd+P) starts empty: type a file name to open a file, or '>' + a command name.
const palette = async (text) => {
	await win.keyboard.press(process.platform === 'darwin' ? 'Meta+P' : 'Control+P');
	const input = win.locator('.quick-input-widget .quick-input-box input');
	await input.waitFor({ state: 'visible' });
	await input.fill(text);
	await win.locator('.quick-input-list .monaco-list-row').first().waitFor({ state: 'visible', timeout: 15_000 });
	await win.keyboard.press('Enter');
};

test('window title says NirvanaIDE', async () => {
	await expect.poll(async () => win.title()).toContain('NirvanaIDE');
});

test('starts on Nirvana Dark', async () => {
	const bg = await win.evaluate(() => getComputedStyle(document.querySelector('.monaco-workbench .part.editor .content') || document.body).getPropertyValue('--vscode-editor-background').trim().toUpperCase());
	expect(bg).toBe('#15171E');
});

test('opens a file in the editor', async () => {
	await palette('Hello.java');
	await expect(win.locator('.tab.active')).toContainText('Hello.java', { timeout: 15_000 });
	await expect(win.locator('.monaco-editor .view-lines')).toContainText('public class Hello');
});

test('Theme Editor opens from the command palette', async () => {
	await palette('>Nirvana: Open Theme Editor');
	await expect(win.locator('.tab.active')).toContainText('Theme Editor', { timeout: 15_000 });
	await expect(win.locator('iframe.webview')).toHaveCount(1, { timeout: 15_000 });
});

test('Extensions view uses Open VSX', async () => {
	const gallery = await app.evaluate(async ({ app }) => {
		const fs = await import('node:fs'); const path = await import('node:path');
		const p = JSON.parse(fs.readFileSync(path.join(app.getAppPath(), 'product.json'), 'utf8'));
		return p.extensionsGallery?.serviceUrl;
	});
	expect(gallery).toMatch(/^https:\/\/open-vsx\.org\//);
});

test('no Copilot extension is shipped', async () => {
	const has = await app.evaluate(async ({ app }) => {
		const fs = await import('node:fs'); const path = await import('node:path');
		return fs.existsSync(path.join(app.getAppPath(), 'extensions', 'copilot', 'package.json'));
	});
	expect(has).toBe(false);
});

test('screenshot for the release report', async () => {
	await win.screenshot({ path: join(process.env.SENTINEL_OUT || '.', 'release_base_1.0-workbench.png') });
});
