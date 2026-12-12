// Color utilities shared by the theme editor and the theme tests. No dependencies.
'use strict';

/** Parse #RGB, #RGBA, #RRGGBB or #RRGGBBAA into {r,g,b,a} (0-255, a 0-1). Returns null if invalid. */
function parseHex(hex) {
	if (typeof hex !== 'string') { return null; }
	const m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(hex.trim());
	if (!m) { return null; }
	let h = m[1];
	if (h.length <= 4) { h = [...h].map(c => c + c).join(''); }
	const n = (i) => parseInt(h.slice(i, i + 2), 16);
	return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
}

function toHex({ r, g, b, a = 1 }) {
	const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0').toUpperCase();
	return '#' + c(r) + c(g) + c(b) + (a < 1 ? c(a * 255) : '');
}

/** Composite a (possibly translucent) color over an opaque background. */
function over(fg, bg) {
	const f = typeof fg === 'string' ? parseHex(fg) : fg;
	const b = typeof bg === 'string' ? parseHex(bg) : bg;
	if (!f || !b) { return null; }
	const a = f.a;
	return { r: f.r * a + b.r * (1 - a), g: f.g * a + b.g * (1 - a), b: f.b * a + b.b * (1 - a), a: 1 };
}

function luminance(c) {
	const col = typeof c === 'string' ? parseHex(c) : c;
	const ch = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
	return 0.2126 * ch(col.r) + 0.7152 * ch(col.g) + 0.0722 * ch(col.b);
}

/** WCAG 2.x contrast ratio of fg (alpha composited) on bg. */
function contrast(fg, bg) {
	const b = typeof bg === 'string' ? parseHex(bg) : bg;
	const f = over(fg, b);
	if (!f || !b) { return 0; }
	const [l1, l2] = [luminance(f), luminance(b)].sort((x, y) => y - x);
	return (l1 + 0.05) / (l2 + 0.05);
}

function rgbToHsl({ r, g, b }) {
	r /= 255; g /= 255; b /= 255;
	const max = Math.max(r, g, b), min = Math.min(r, g, b);
	let h = 0, s = 0; const l = (max + min) / 2;
	if (max !== min) {
		const d = max - min;
		s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
		h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
		h /= 6;
	}
	return { h: h * 360, s, l };
}

function hslToRgb({ h, s, l }) {
	h = ((h % 360) + 360) % 360 / 360;
	const hue = (p, q, t) => { if (t < 0) { t += 1; } if (t > 1) { t -= 1; } if (t < 1 / 6) { return p + (q - p) * 6 * t; } if (t < 1 / 2) { return q; } if (t < 2 / 3) { return p + (q - p) * (2 / 3 - t) * 6; } return p; };
	if (s === 0) { return { r: l * 255, g: l * 255, b: l * 255, a: 1 }; }
	const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
	return { r: hue(p, q, h + 1 / 3) * 255, g: hue(p, q, h) * 255, b: hue(p, q, h - 1 / 3) * 255, a: 1 };
}

/** Move a color's lightness until it reaches `target` contrast on bg (or gives up). */
function ensureContrast(fg, bg, target) {
	let c = parseHex(fg); const b = parseHex(bg);
	if (!c || !b) { return fg; }
	if (contrast(c, b) >= target) { return fg; }
	const hsl = rgbToHsl(c);
	const dir = luminance(b) > 0.4 ? -1 : 1;
	for (let i = 0; i < 100 && contrast(c, b) < target; i++) {
		hsl.l = Math.max(0, Math.min(1, hsl.l + dir * 0.01));
		c = { ...hslToRgb(hsl), a: c.a };
	}
	return toHex(c);
}

/**
 * Generate a full palette from one or two seed colors, for "new theme from seed".
 * type: 'dark' | 'light'
 */
function paletteFromSeed(accentHex, type = 'dark', accent2Hex) {
	const a = parseHex(accentHex) || parseHex('#7C8CFF');
	const { h } = rgbToHsl(a);
	const dark = type !== 'light';
	const tone = (l, s = 0.12) => toHex(hslToRgb({ h, s, l }));
	const bg = dark ? tone(0.10) : tone(0.985, 0.2);
	const accent2 = accent2Hex || toHex(hslToRgb({ h: h + 150, s: 0.55, l: dark ? 0.55 : 0.32 }));
	return {
		type, bg,
		bgAlt: dark ? tone(0.08) : tone(0.955, 0.15),
		bgRaised: dark ? tone(0.13) : '#FFFFFF',
		border: dark ? tone(0.19) : tone(0.88),
		fg: ensureContrast(dark ? tone(0.88, 0.1) : tone(0.15, 0.2), bg, 7),
		fgMuted: ensureContrast(dark ? tone(0.6, 0.08) : tone(0.4, 0.1), bg, 4.5),
		accent: ensureContrast(toHex(a), bg, 4.5),
		accent2: ensureContrast(accent2, bg, 4.5),
	};
}

module.exports = { parseHex, toHex, over, luminance, contrast, rgbToHsl, hslToRgb, ensureContrast, paletteFromSeed };
