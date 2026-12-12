#!/usr/bin/env node
// Generates the Nirvana color themes from a small palette per variant.
// Run: node build-themes.mjs   (writes ./themes/*.json)
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

export const PALETTES = {
  'nirvana-dark': {
    label: 'Nirvana Dark', type: 'dark',
    bg: '#15171E', bgAlt: '#111319', bgRaised: '#1B1E27', border: '#262A36',
    fg: '#D7DAE3', fgMuted: '#8A90A2', accent: '#7C8CFF', accent2: '#3FD1C1',
    selection: '#7C8CFF40', lineHl: '#1D2029',
    syntax: { keyword: '#C792EA', fn: '#82AAFF', type: '#FFCB6B', string: '#A5D6A7', number: '#F78C6C', comment: '#636A7E', variable: '#D7DAE3', constant: '#FF9CAC', tag: '#7FDBCA', attr: '#E5C07B', operator: '#89DDFF' },
    error: '#FF6B7A', warning: '#F5C26B', info: '#6CB6FF', added: '#57C78A', modified: '#6CB6FF', deleted: '#FF6B7A',
  },
  'nirvana-dim': {
    label: 'Nirvana Dim', type: 'dark',
    bg: '#22252E', bgAlt: '#1D2028', bgRaised: '#2A2E39', border: '#353A47',
    fg: '#CDD1DC', fgMuted: '#8D93A3', accent: '#8F9BFF', accent2: '#5CCFC3',
    selection: '#8F9BFF38', lineHl: '#282C36',
    syntax: { keyword: '#C8A2EE', fn: '#8DB4FF', type: '#F2CC7A', string: '#AED8A4', number: '#F2A07B', comment: '#6E7587', variable: '#CDD1DC', constant: '#F3A6B5', tag: '#86D9CB', attr: '#E2C487', operator: '#93D7F0' },
    error: '#F57B88', warning: '#E9C27A', info: '#7DB8F5', added: '#68C493', modified: '#7DB8F5', deleted: '#F57B88',
  },
  'nirvana-light': {
    label: 'Nirvana Light', type: 'light',
    bg: '#FBFBFD', bgAlt: '#F2F3F7', bgRaised: '#FFFFFF', border: '#DDE0E8',
    fg: '#1F2330', fgMuted: '#5E6577', accent: '#4F5BD5', accent2: '#0B7268',
    selection: '#4F5BD52E', lineHl: '#F1F2F7',
    syntax: { keyword: '#8A3FC4', fn: '#2F5BD3', type: '#9A6200', string: '#2E7D32', number: '#C2410C', comment: '#6B7280', variable: '#1F2330', constant: '#B4235A', tag: '#0F766E', attr: '#8A5A00', operator: '#0369A1' },
    error: '#C62839', warning: '#A15C00', info: '#1D64C8', added: '#23702F', modified: '#1D64C8', deleted: '#C62839',
  },
  'nirvana-hc-dark': {
    label: 'Nirvana High Contrast Dark', type: 'hc',
    bg: '#000000', bgAlt: '#000000', bgRaised: '#0A0A0A', border: '#FFFFFF',
    fg: '#FFFFFF', fgMuted: '#E0E0E0', accent: '#9FB0FF', accent2: '#5FF5E3',
    selection: '#9FB0FF66', lineHl: '#101010',
    syntax: { keyword: '#E5B8FF', fn: '#A8C8FF', type: '#FFE08A', string: '#B9F3B5', number: '#FFB38A', comment: '#B8B8B8', variable: '#FFFFFF', constant: '#FFB8C6', tag: '#8FF5E6', attr: '#FFE08A', operator: '#A6ECFF' },
    error: '#FF8A95', warning: '#FFD580', info: '#9CC9FF', added: '#7EE6A6', modified: '#9CC9FF', deleted: '#FF8A95',
  },
  'nirvana-hc-light': {
    label: 'Nirvana High Contrast Light', type: 'hcLight',
    bg: '#FFFFFF', bgAlt: '#FFFFFF', bgRaised: '#FFFFFF', border: '#0B0B0B',
    fg: '#000000', fgMuted: '#1F1F1F', accent: '#2A33A8', accent2: '#00594F',
    selection: '#2A33A840', lineHl: '#F2F2F2',
    syntax: { keyword: '#5B1A8F', fn: '#1A3E9E', type: '#6B4300', string: '#1B5E20', number: '#9A2F00', comment: '#3F3F3F', variable: '#000000', constant: '#8C1239', tag: '#00594F', attr: '#6B4300', operator: '#00476E' },
    error: '#A3121F', warning: '#7A4500', info: '#0F4C9E', added: '#145224', modified: '#0F4C9E', deleted: '#A3121F',
  },
};

export function buildTheme(p) {
  const c = {
    // Base
    'foreground': p.fg, 'descriptionForeground': p.fgMuted, 'focusBorder': p.accent,
    'widget.border': p.border, 'contrastBorder': p.type.startsWith('hc') ? p.border : undefined,
    'icon.foreground': p.fgMuted, 'textLink.foreground': p.accent, 'textLink.activeForeground': p.accent2,
    'selection.background': p.selection,
    // Editor
    'editor.background': p.bg, 'editor.foreground': p.fg,
    'editorLineNumber.foreground': p.fgMuted,
    'editorLineNumber.activeForeground': p.fg, 'editorCursor.foreground': p.accent2,
    'editor.selectionBackground': p.selection, 'editor.lineHighlightBackground': p.lineHl,
    'editor.findMatchBackground': p.accent + '55', 'editor.findMatchHighlightBackground': p.accent + '30',
    'editorIndentGuide.background1': p.border, 'editorIndentGuide.activeBackground1': p.fgMuted,
    'editorWhitespace.foreground': p.border, 'editorBracketMatch.border': p.accent2,
    'editorError.foreground': p.error, 'editorWarning.foreground': p.warning, 'editorInfo.foreground': p.info,
    'editorGutter.addedBackground': p.added, 'editorGutter.modifiedBackground': p.modified, 'editorGutter.deletedBackground': p.deleted,
    'editorWidget.background': p.bgRaised, 'editorWidget.border': p.border,
    'editorSuggestWidget.background': p.bgRaised, 'editorSuggestWidget.selectedBackground': p.accent + '30',
    'editorHoverWidget.background': p.bgRaised, 'editorHoverWidget.border': p.border,
    'editorGroupHeader.tabsBackground': p.bgAlt, 'editorGroup.border': p.border,
    'editorInlayHint.foreground': p.fgMuted, 'editorInlayHint.background': p.bgAlt,
    'editorGhostText.foreground': p.fgMuted,
    // Tabs
    'tab.activeBackground': p.bg, 'tab.inactiveBackground': p.bgAlt, 'tab.activeForeground': p.fg,
    'tab.inactiveForeground': p.fgMuted, 'tab.border': p.bgAlt, 'tab.activeBorderTop': p.accent,
    // Workbench chrome
    'activityBar.background': p.bgAlt, 'activityBar.foreground': p.fg, 'activityBar.inactiveForeground': p.fgMuted,
    'activityBar.activeBorder': p.accent, 'activityBarBadge.background': p.accent, 'activityBarBadge.foreground': p.type === 'light' || p.type === 'hcLight' ? '#FFFFFF' : '#0B0D12',
    'sideBar.background': p.bgAlt, 'sideBar.foreground': p.fg, 'sideBar.border': p.border,
    'sideBarSectionHeader.background': p.bgAlt, 'sideBarTitle.foreground': p.fgMuted,
    'list.activeSelectionBackground': p.accent + '33', 'list.activeSelectionForeground': p.fg,
    'list.inactiveSelectionBackground': p.accent + '1F', 'list.hoverBackground': p.fg + '0F',
    'list.highlightForeground': p.accent2,
    'titleBar.activeBackground': p.bgAlt, 'titleBar.activeForeground': p.fg, 'titleBar.inactiveBackground': p.bgAlt,
    'titleBar.border': p.border,
    'statusBar.background': p.bgAlt, 'statusBar.foreground': p.fgMuted, 'statusBar.border': p.border,
    'statusBar.debuggingBackground': p.warning, 'statusBar.debuggingForeground': '#000000',
    'statusBarItem.remoteBackground': p.accent, 'statusBarItem.remoteForeground': p.type === 'light' || p.type === 'hcLight' ? '#FFFFFF' : '#0B0D12',
    'panel.background': p.bgAlt, 'panel.border': p.border, 'panelTitle.activeBorder': p.accent,
    'terminal.background': p.bgAlt, 'terminal.foreground': p.fg, 'terminalCursor.foreground': p.accent2,
    'terminal.ansiBlue': p.syntax.fn, 'terminal.ansiCyan': p.syntax.operator, 'terminal.ansiGreen': p.syntax.string,
    'terminal.ansiMagenta': p.syntax.keyword, 'terminal.ansiRed': p.error, 'terminal.ansiYellow': p.syntax.type,
    'input.background': p.bg, 'input.border': p.border, 'input.foreground': p.fg, 'input.placeholderForeground': p.fgMuted,
    'inputOption.activeBorder': p.accent,
    'button.background': p.accent, 'button.foreground': p.type === 'light' || p.type === 'hcLight' ? '#FFFFFF' : '#0B0D12',
    'button.hoverBackground': p.accent2, 'button.secondaryBackground': p.bgRaised, 'button.secondaryForeground': p.fg,
    'badge.background': p.accent, 'badge.foreground': p.type === 'light' || p.type === 'hcLight' ? '#FFFFFF' : '#0B0D12',
    'progressBar.background': p.accent2,
    'dropdown.background': p.bgRaised, 'dropdown.border': p.border,
    'quickInput.background': p.bgRaised, 'quickInputList.focusBackground': p.accent + '33',
    'menu.background': p.bgRaised, 'menu.selectionBackground': p.accent + '33', 'menu.border': p.border,
    'notifications.background': p.bgRaised, 'notifications.border': p.border,
    'scrollbarSlider.background': p.fg + '1A', 'scrollbarSlider.hoverBackground': p.fg + '2E', 'scrollbarSlider.activeBackground': p.fg + '40',
    'gitDecoration.addedResourceForeground': p.added, 'gitDecoration.modifiedResourceForeground': p.modified,
    'gitDecoration.deletedResourceForeground': p.deleted, 'gitDecoration.untrackedResourceForeground': p.accent2,
    'diffEditor.insertedTextBackground': p.added + '26', 'diffEditor.removedTextBackground': p.deleted + '26',
    'notebook.cellEditorBackground': p.bgAlt, 'notebook.focusedCellBorder': p.accent,
  };
  for (const k of Object.keys(c)) if (c[k] === undefined) delete c[k];

  const s = p.syntax;
  const tokenColors = [
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: s.comment, fontStyle: 'italic' } },
    { scope: ['keyword', 'storage.type', 'storage.modifier', 'keyword.control'], settings: { foreground: s.keyword } },
    { scope: ['keyword.operator', 'punctuation.accessor'], settings: { foreground: s.operator } },
    { scope: ['string', 'string.quoted', 'string.template'], settings: { foreground: s.string } },
    { scope: ['constant.numeric'], settings: { foreground: s.number } },
    { scope: ['constant.language', 'constant.other', 'variable.other.constant'], settings: { foreground: s.constant } },
    { scope: ['entity.name.function', 'support.function', 'meta.function-call'], settings: { foreground: s.fn } },
    { scope: ['entity.name.type', 'entity.name.class', 'support.type', 'support.class', 'entity.other.inherited-class'], settings: { foreground: s.type } },
    { scope: ['variable', 'variable.parameter'], settings: { foreground: s.variable } },
    { scope: ['entity.name.tag'], settings: { foreground: s.tag } },
    { scope: ['entity.other.attribute-name', 'meta.decorator', 'storage.type.annotation'], settings: { foreground: s.attr } },
    { scope: ['markup.heading'], settings: { foreground: s.fn, fontStyle: 'bold' } },
    { scope: ['markup.bold'], settings: { fontStyle: 'bold' } },
    { scope: ['markup.italic'], settings: { fontStyle: 'italic' } },
    { scope: ['invalid'], settings: { foreground: p.error } },
  ];

  const semanticTokenColors = {
    'function': s.fn, 'method': s.fn, 'class': s.type, 'interface': s.type, 'enum': s.type, 'type': s.type,
    'parameter': s.variable, 'property': s.variable, 'enumMember': s.constant, 'variable.readonly': s.constant,
    'decorator': s.attr, 'namespace': s.tag, 'keyword': s.keyword,
  };

  return {
    $schema: 'vscode://schemas/color-theme',
    name: p.label,
    type: p.type === 'hc' ? 'hc' : p.type === 'hcLight' ? 'hcLight' : p.type,
    semanticHighlighting: true,
    colors: c,
    tokenColors,
    semanticTokenColors,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = join(here, 'themes');
  mkdirSync(out, { recursive: true });
  for (const [id, p] of Object.entries(PALETTES)) {
    writeFileSync(join(out, `${id}-color-theme.json`), JSON.stringify(buildTheme(p), null, 2) + '\n');
    console.log('wrote', id);
  }
}
