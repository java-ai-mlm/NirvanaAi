// Theme Editor webview. Talks to src/extension.js with postMessage.
(function () {
	'use strict';
	const vscode = acquireVsCodeApi();
	const app = document.getElementById('app');
	let state = null;
	let filter = (vscode.getState() || {}).filter || '';

	window.addEventListener('message', (e) => {
		const m = e.data;
		if (m.type === 'load' || !document.getElementById('pv-wrap')) { state = m; render(); return; }
		if (m.type === 'update') {
			const typeChanged = state.doc.type !== m.doc.type || state.baseLabel !== m.baseLabel;
			state = m;
			if (typeChanged) { render(); } else { refresh(); }
		}
	});
	vscode.postMessage({ type: 'ready' });

	// ---------- color helpers (mirror of src/color.js, kept tiny) ----------
	const parse = (h) => { const m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec((h || '').trim()); if (!m) { return null; } let x = m[1]; if (x.length <= 4) { x = [...x].map(c => c + c).join(''); } const n = i => parseInt(x.slice(i, i + 2), 16); return { r: n(0), g: n(2), b: n(4), a: x.length === 8 ? n(6) / 255 : 1 }; };
	const lum = (c) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
	const ratio = (fg, bg) => { const f = parse(fg), b = parse(bg); if (!f || !b) { return null; } const o = { r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a) }; const [h, l] = [lum(o), lum(b)].sort((x, y) => y - x); return (h + 0.05) / (l + 0.05); };
	const six = (h) => { const c = parse(h); if (!c) { return '#000000'; } return '#' + [c.r, c.g, c.b].map(v => v.toString(16).padStart(2, '0')).join(''); };
	const alphaSuffix = (h) => { const c = parse(h); return c && c.a < 1 ? Math.round(c.a * 255).toString(16).padStart(2, '0').toUpperCase() : ''; };
	const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

	// ---------- render ----------
	function render() {
		const focusId = document.activeElement && document.activeElement.id;
		const sel = focusId && document.activeElement.selectionStart;
		const { doc, groups, syntax, audit, errors, live, baseLabel, themes, minContrast } = state;
		const c = doc.colors;
		const q = filter.toLowerCase();

		const row = (key, against, kind) => {
			const v = c[key] || '';
			const r = against ? ratio(v, c[against]) : null;
			const need = kind === 'ui' ? (minContrast >= 7 ? 4.5 : 3) : minContrast;
			const bad = r !== null && r < need;
			const id = 'c-' + key.replace(/\W/g, '_');
			return `<div class="row" data-key="${esc(key)}">
				<label for="${id}" class="key" title="${esc(key)}">${esc(key)}</label>
				<input type="color" class="swatch" aria-label="Pick ${esc(key)}" data-key="${esc(key)}" value="${six(v)}" ${v ? '' : 'data-empty="1"'}>
				<input type="text" class="hex" id="${id}" data-key="${esc(key)}" value="${esc(v)}" placeholder="inherit" spellcheck="false" maxlength="9">
				${r === null ? '<span class="chip none"></span>' : `<span class="chip ${bad ? 'bad' : 'ok'}" title="Contrast against ${esc(against)}">${r.toFixed(1)}:1</span>`}
			</div>`;
		};

		const groupHtml = groups.map(g => {
			const rows = g.keys.filter(([k]) => !q || k.toLowerCase().includes(q)).map(([k, a, kind]) => row(k, a, kind)).join('');
			return rows ? `<section class="group"><h2>${esc(g.label)}</h2>${rows}</section>` : '';
		}).join('');

		const extraKeys = Object.keys(c).filter(k => !groups.some(g => g.keys.some(([x]) => x === k)) && (!q || k.toLowerCase().includes(q)));
		const extraHtml = q && extraKeys.length ? `<section class="group"><h2>Other keys in this theme</h2>${extraKeys.slice(0, 80).map(k => row(k, null)).join('')}</section>` : '';

		const synHtml = syntax.filter(s => !q || s.label.toLowerCase().includes(q) || s.id.includes(q)).map(s => {
			const v = doc.syntax[s.id] || '';
			const r = ratio(v, c['editor.background']);
			const need = s.id === 'comment' && minContrast < 7 ? 3 : minContrast;
			return `<div class="row">
				<label for="s-${s.id}" class="key">${esc(s.label)}</label>
				<input type="color" class="swatch" aria-label="Pick ${esc(s.label)}" data-syntax="${s.id}" value="${six(v)}">
				<input type="text" class="hex" id="s-${s.id}" data-syntax="${s.id}" value="${esc(v)}" spellcheck="false" maxlength="9">
				${r === null ? '<span class="chip none"></span>' : `<span class="chip ${r < need ? 'bad' : 'ok'}">${r.toFixed(1)}:1</span>`}
			</div>`;
		}).join('');

		app.innerHTML = `
		<header class="bar">
			<div class="field grow"><label for="name">Theme name</label><input id="name" type="text" value="${esc(doc.name)}" maxlength="60"></div>
			<div class="field"><label for="ttype">Type</label><select id="ttype">${['dark', 'light', 'hc', 'hcLight'].map(t => `<option value="${t}" ${doc.type === t ? 'selected' : ''}>${{ dark: 'Dark', light: 'Light', hc: 'High contrast dark', hcLight: 'High contrast light' }[t]}</option>`).join('')}</select></div>
			<div class="field"><label for="base">Start from</label><select id="base">${themes.map(t => `<option ${t === baseLabel ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
			<label class="toggle"><input id="live" type="checkbox" ${live ? 'checked' : ''}> Live preview in IDE</label>
		</header>
		<div class="actions">
			<button id="fix" class="secondary" ${audit.length ? '' : 'disabled'}>${audit.length ? `Fix ${audit.length} contrast issue${audit.length > 1 ? 's' : ''}` : 'Contrast OK'}</button>
			<button id="export" class="secondary">Export JSON</button>
			<button id="install" class="primary" ${errors.length ? 'disabled' : ''}>Save and install theme</button>
			<button id="reset" class="link">Discard changes</button>
		</div>
		<div id="errors">${errors.length ? `<div class="errors" role="alert">${errors.map(esc).join('<br>')}</div>` : ''}</div>
		<div class="layout">
			<main>
				<section class="seed">
					<h2>Generate from colors</h2>
					<div class="seedrow">
						<label>Accent <input type="color" id="seedA" value="${six(c['focusBorder'] || '#7C8CFF')}"></label>
						<label>Second accent <input type="color" id="seedB" value="${six(c['editorCursor.foreground'] || '#3FD1C1')}"></label>
						<select id="seedBase"><option value="dark" ${doc.type !== 'light' ? 'selected' : ''}>Dark</option><option value="light" ${doc.type === 'light' ? 'selected' : ''}>Light</option></select>
						<button id="seed" class="secondary">Generate palette</button>
					</div>
					<p class="hint">Rebuilds backgrounds, text and accents from your colors, then adjusts syntax colors to stay readable.</p>
				</section>
				<input id="filter" class="filter" type="search" placeholder="Filter colors (for example: tab, button, git)" value="${esc(filter)}" aria-label="Filter colors">
				<section class="group"><h2>Syntax</h2>${synHtml}</section>
				${groupHtml}${extraHtml}
			</main>
			<aside><div id="pv-wrap">${preview(doc)}</div>
				<div class="target">Contrast target: ${minContrast}:1${minContrast < 7 ? ' (comments 3:1)' : ''}, WCAG ${minContrast >= 7 ? 'AAA' : 'AA'}</div>
			</aside>
		</div>`;

		if (focusId) { const el = document.getElementById(focusId); if (el) { el.focus(); if (typeof sel === 'number' && el.setSelectionRange) { try { el.setSelectionRange(sel, sel); } catch { } } } }
	}

	/** Light update: values, chips, preview and buttons, without replacing focused inputs. */
	function refresh() {
		const { doc, audit, errors, minContrast, groups } = state;
		const c = doc.colors;
		const against = new Map(groups.flatMap(g => g.keys.map(([k, a]) => [k, a])));
		const kinds = new Map(groups.flatMap(g => g.keys.map(([k, , t]) => [k, t])));
		for (const r of app.querySelectorAll('.row')) {
			const sw = r.querySelector('.swatch'), hx = r.querySelector('.hex'), chip = r.querySelector('.chip');
			const key = hx.dataset.key, syn = hx.dataset.syntax;
			const v = key ? (c[key] || '') : (doc.syntax[syn] || '');
			if (document.activeElement !== hx && hx.value !== v) { hx.value = v; }
			if (document.activeElement !== sw) { sw.value = six(v); }
			const bg = key ? (against.get(key) ? c[against.get(key)] : null) : c['editor.background'];
			const rr = bg ? ratio(v, bg) : null;
			const need = syn === 'comment' && minContrast < 7 ? 3 : kinds.get(key) === 'ui' ? (minContrast >= 7 ? 4.5 : 3) : minContrast;
			chip.className = 'chip ' + (rr === null ? 'none' : rr < need ? 'bad' : 'ok');
			chip.textContent = rr === null ? '' : rr.toFixed(1) + ':1';
		}
		document.getElementById('pv-wrap').innerHTML = preview(doc);
		const fix = document.getElementById('fix');
		fix.disabled = !audit.length;
		fix.textContent = audit.length ? `Fix ${audit.length} contrast issue${audit.length > 1 ? 's' : ''}` : 'Contrast OK';
		document.getElementById('install').disabled = errors.length > 0;
		document.getElementById('errors').innerHTML = errors.length ? `<div class="errors" role="alert">${errors.map(esc).join('<br>')}</div>` : '';
		document.getElementById('live').checked = !!state.live;
	}

	function preview(doc) {
		const c = doc.colors, s = doc.syntax;
		const v = (k, d) => esc(c[k] || d);
		const t = (id, txt) => `<span style="color:${esc(s[id] || c['editor.foreground'] || '#ccc')}${id === 'comment' ? ';font-style:italic' : ''}">${esc(txt)}</span>`;
		return `<div class="pv" aria-label="Preview">
			<div class="pv-title" style="background:${v('titleBar.activeBackground', '#222')};color:${v('titleBar.activeForeground', '#ddd')}">${esc(doc.name)}</div>
			<div class="pv-body">
				<div class="pv-act" style="background:${v('activityBar.background', '#222')}"><i style="background:${v('activityBar.foreground', '#ddd')};box-shadow:-3px 0 0 ${v('activityBar.activeBorder', '#888')}"></i><i style="background:${v('activityBar.foreground', '#ddd')};opacity:.45"></i><i style="background:${v('activityBar.foreground', '#ddd')};opacity:.45"></i></div>
				<div class="pv-side" style="background:${v('sideBar.background', '#252526')};color:${v('sideBar.foreground', '#ccc')};border-right:1px solid ${v('sideBar.border', 'transparent')}">
					<div class="pv-h" style="color:${v('descriptionForeground', '#999')}">EXPLORER</div>
					<div>src</div><div class="pv-sel" style="background:${v('list.activeSelectionBackground', '#094771')}">&nbsp;&nbsp;App.java</div>
					<div style="color:${v('gitDecoration.modifiedResourceForeground', '#e2c08d')}">&nbsp;&nbsp;Service.java</div>
					<div style="color:${v('gitDecoration.addedResourceForeground', '#81b88b')}">&nbsp;&nbsp;Test.java</div>
				</div>
				<div class="pv-main">
					<div class="pv-tabs" style="background:${v('tab.inactiveBackground', '#2d2d2d')}">
						<span style="background:${v('tab.activeBackground', '#1e1e1e')};color:${v('tab.activeForeground', '#fff')};box-shadow:inset 0 2px 0 ${v('tab.activeBorderTop', 'transparent')}">App.java</span>
						<span style="color:${v('tab.inactiveForeground', '#999')}">Service.java</span>
					</div>
					<pre class="pv-code" style="background:${v('editor.background', '#1e1e1e')};color:${v('editor.foreground', '#d4d4d4')}"><span class="ln" style="color:${v('editorLineNumber.foreground', '#858585')}">1</span>${t('comment', '// Greets the team')}
<span class="ln" style="color:${v('editorLineNumber.foreground', '#858585')}">2</span>${t('attribute', '@Service')}
<span class="ln" style="color:${v('editorLineNumber.foreground', '#858585')}">3</span>${t('keyword', 'public class ')}${t('type', 'Greeter')} {
<span class="ln" style="color:${v('editorLineNumber.activeForeground', '#c6c6c6')}">4</span><span style="background:${v('editor.lineHighlightBackground', 'transparent')};display:inline-block;width:92%">  ${t('keyword', 'private static final ')}${t('type', 'int')} ${t('constant', 'MAX')} ${t('operator', '=')} ${t('number', '42')};<span class="cur" style="background:${v('editorCursor.foreground', '#fff')}"></span></span>
<span class="ln" style="color:${v('editorLineNumber.foreground', '#858585')}">5</span>  ${t('type', 'String')} ${t('function', 'greet')}(${t('type', 'String')} ${t('variable', 'name')}) {
<span class="ln" style="color:${v('editorLineNumber.foreground', '#858585')}">6</span>    ${t('keyword', 'return')} ${t('string', '"Hello, "')} ${t('operator', '+')} <span style="background:${v('editor.selectionBackground', '#264f78')}">${t('variable', 'name')}</span>;
<span class="ln" style="color:${v('editorLineNumber.foreground', '#858585')}">7</span>  }
<span class="ln" style="color:${v('editorLineNumber.foreground', '#858585')}">8</span>}</pre>
					<div class="pv-panel" style="background:${v('panel.background', '#1e1e1e')};border-top:1px solid ${v('panel.border', '#333')};color:${v('terminal.foreground', '#ccc')}">$ mvn test <span style="color:${v('editorError.foreground', '#f14c4c')}">1 failure</span> · <span style="color:${v('editorWarning.foreground', '#cca700')}">2 warnings</span></div>
					<div class="pv-btns" style="background:${v('editor.background', '#1e1e1e')}"><span style="background:${v('button.background', '#0e639c')};color:${v('button.foreground', '#fff')}">Run</span><span style="background:${v('input.background', '#3c3c3c')};color:${v('input.foreground', '#ccc')};border:1px solid ${v('input.border', 'transparent')}">Search…</span><span class="badge" style="background:${v('badge.background', '#4d4d4d')};color:${v('badge.foreground', '#fff')}">3</span></div>
				</div>
			</div>
			<div class="pv-status" style="background:${v('statusBar.background', '#007acc')};color:${v('statusBar.foreground', '#fff')}">main ✓ &nbsp; Ln 4, Col 38 &nbsp; Java</div>
		</div>`;
	}

	// ---------- events ----------
	let hexTimer;
	app.addEventListener('input', (e) => {
		const el = e.target;
		if (el.id === 'filter') { filter = el.value; vscode.setState({ filter }); render(); return; }
		if (el.id === 'name') { vscode.postMessage({ type: 'setMeta', name: el.value }); return; }
		if (el.classList.contains('swatch')) {
			const key = el.dataset.key, syn = el.dataset.syntax;
			const hexEl = el.parentElement.querySelector('.hex');
			const val = el.value.toUpperCase() + alphaSuffix(hexEl && hexEl.value);
			if (key) { vscode.postMessage({ type: 'setColor', key, value: val }); } else { vscode.postMessage({ type: 'setSyntax', id: syn, value: val }); }
			return;
		}
		if (el.classList.contains('hex')) {
			clearTimeout(hexTimer);
			hexTimer = setTimeout(() => {
				const v = el.value.trim();
				if (v && !parse(v)) { el.setAttribute('aria-invalid', 'true'); return; }
				el.removeAttribute('aria-invalid');
				if (el.dataset.key) { vscode.postMessage({ type: 'setColor', key: el.dataset.key, value: v ? v.toUpperCase() : null }); }
				else if (v) { vscode.postMessage({ type: 'setSyntax', id: el.dataset.syntax, value: v.toUpperCase() }); }
			}, 250);
		}
	});
	app.addEventListener('change', (e) => {
		const el = e.target;
		if (el.id === 'ttype') { vscode.postMessage({ type: 'setMeta', themeType: el.value }); }
		if (el.id === 'base') { vscode.postMessage({ type: 'switchBase', label: el.value }); }
		if (el.id === 'live') { vscode.postMessage({ type: 'toggleLive', value: el.checked }); }
	});
	app.addEventListener('click', (e) => {
		const id = e.target.id;
		if (id === 'fix') { vscode.postMessage({ type: 'fixContrast' }); }
		if (id === 'export') { vscode.postMessage({ type: 'exportJson' }); }
		if (id === 'install') { vscode.postMessage({ type: 'install' }); }
		if (id === 'reset') { vscode.postMessage({ type: 'reset' }); }
		if (id === 'seed') { vscode.postMessage({ type: 'seed', accent: document.getElementById('seedA').value, accent2: document.getElementById('seedB').value, base: document.getElementById('seedBase').value }); }
	});
}());
