#!/usr/bin/env node
// Sentinel static gate: the prepared source (or a packaged app's resources) must carry
// NirvanaIDE identity and must not reference Microsoft-only services or trademarks.
// Usage: node sentinel/checks/brand-audit.mjs <path to prepared vscode/ or app resources/app>
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.argv[2];
if (!root) { console.error('usage: brand-audit.mjs <vscode dir or resources/app dir>'); process.exit(2); }

const results = [];
const ok = (name, pass, detail = '') => results.push({ name, pass, detail });

const product = JSON.parse(readFileSync(join(root, 'product.json'), 'utf8'));
ok('product name is NirvanaIDE', product.nameLong === 'NirvanaIDE' && product.nameShort === 'NirvanaIDE', product.nameLong);
ok('application name', product.applicationName === 'nirvana-ide', product.applicationName);
ok('own data folder', product.dataFolderName === '.nirvana-ide', product.dataFolderName);
ok('URL protocol', product.urlProtocol === 'nirvana-ide', product.urlProtocol);
ok('extension gallery is Open VSX', /^https:\/\/open-vsx\.org\//.test(product.extensionsGallery?.serviceUrl || ''), product.extensionsGallery?.serviceUrl);
ok('no Visual Studio Marketplace', !JSON.stringify(product).includes('marketplace.visualstudio.com/_apis'), '');
ok('no Microsoft voice service', !('voiceWsUrl' in product), '');
ok('telemetry disabled in product', product.enableTelemetry === false, String(product.enableTelemetry));
ok('Nirvana release marker', product.nirvana?.release === 'release_base_1.0', product.nirvana?.release);

const ids = JSON.stringify(product);
ok('no Microsoft product identity strings', !/Microsoft Code OSS|com\.visualstudio\.code|"vscodeoss"|code-server-oss/.test(ids), '');

const appIdKeys = ['win32x64AppId', 'win32arm64AppId', 'win32x64UserAppId', 'win32arm64UserAppId'];
const upstreamIds = ['D77B7E06-80BA-4137-BCF4-654B95CCEBC5', 'D1ACE434-89C5-48D1-88D3-E2991DF85475', 'CC6B787D-37A0-49E8-AE24-8559A032BE0C', '3AEBF0C8-F733-4AD4-BADE-FDB816D53D7B'];
ok('own Windows installer IDs', appIdKeys.every(k => product[k] && !upstreamIds.some(u => product[k].includes(u))), '');

for (const lic of ['LICENSE.txt', 'ThirdPartyNotices.txt']) {
	ok(`upstream ${lic} kept`, existsSync(join(root, lic)), '');
}

const telemetry = join(root, 'src/vs/platform/telemetry/common/telemetryService.ts');
if (existsSync(telemetry)) {
	ok('telemetry setting defaults to off (patch 0001)', /'default': TelemetryConfiguration\.OFF/.test(readFileSync(telemetry, 'utf8')), '');
}
const chat = join(root, 'src/vs/workbench/contrib/chat/browser/chat.shared.contribution.ts');
if (existsSync(chat)) {
	const s = readFileSync(chat, 'utf8');
	const i = s.indexOf('[ChatAIDisabledSettingId]: {');
	ok('Copilot AI hidden by default (patch 0002)', i > 0 && /default: true/.test(s.slice(i, i + 400)), '');
}
const extLib = join(root, 'build/lib/extensions.ts');
if (existsSync(extLib)) {
	ok('Copilot not packaged (patch 0003)', readFileSync(extLib, 'utf8').includes("process.env['NIRVANA_SHIP_COPILOT'] !== '1'"), '');
} else {
	ok('Copilot not shipped in packaged app', !existsSync(join(root, 'extensions', 'copilot', 'package.json')), '');
}
for (const ext of ['nirvana-themes', 'nirvana-theme-editor']) {
	ok(`built-in extension ${ext}`, existsSync(join(root, 'extensions', ext, 'package.json')), '');
}

let failed = 0;
for (const r of results) {
	if (!r.pass) { failed++; }
	console.log(`${r.pass ? 'ok  ' : 'FAIL'}  ${r.name}${r.detail && !r.pass ? `  (${r.detail})` : ''}`);
}
console.log(`\nbrand audit: ${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
