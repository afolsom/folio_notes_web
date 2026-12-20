import { formatDisplayDate, isReminderToken, parseDateToken } from './markdownDateEngine';
import { findWebLinkAtOffset, type WebLinkSpan } from './markdownLinkEngine';
import { findActiveWikiLinkQuery, type ActiveWikiLinkQuery } from './wikiLinkEngine';
import { findDateMentionAtOffset, type DateMentionSpan } from './markdownDateEngine';

export type MarkdownAction =
  | 'H1'
  | 'H2'
  | 'H3'
  | 'BULLET'
  | 'NUMBERED'
  | 'CHECKLIST'
  | 'BOLD'
  | 'ITALIC'
  | 'STRIKETHROUGH'
  | 'INLINE_CODE'
  | 'CODE_BLOCK'
  | 'QUOTE'
  | 'DIVIDER'
  | 'INDENT'
  | 'OUTDENT';

export interface ActiveMathExpression {
  latex: string;
  isBlock: boolean;
  rangeStart: number;
  rangeEnd: number;
}

export interface ActiveFormattingState {
  headingLevel: number;
  isBullet: boolean;
  isNumbered: boolean;
  isChecklist: boolean;
  isChecked: boolean;
  isQuote: boolean;
  isBold: boolean;
  isItalic: boolean;
  isStrikethrough: boolean;
  isInlineCode: boolean;
  isCodeBlock: boolean;
  codeBlockLanguage: string | null;
  activeMath: ActiveMathExpression | null;
  activeWikiLinkQuery: ActiveWikiLinkQuery | null;
  activeWebLink: WebLinkSpan | null;
  activeDate: DateMentionSpan | null;
}

export interface DisplayMathBlockInfo {
  blockStart: number;
  blockEnd: number;
  latex: string;
}

export interface EditResult {
  text: string;
  selStart: number;
  selEnd: number;
}

const HEADING_RE = /^(#{1,6})\s(.*)$/;
const CHECKLIST_RE = /^(\s*)[-*+]\s\[([ xX])\]\s(.*)$/;
const BULLET_RE = /^(\s*)[-*+]\s(.*)$/;
const NUMBERED_RE = /^(\s*)(\d+)\.\s(.*)$/;
const QUOTE_RE = /^(\s*)>\s?(.*)$/;

function findLineStart(text: string, pos: number): number {
  if (pos <= 0) return 0;
  const idx = text.lastIndexOf('\n', Math.max(0, pos - 1));
  return idx === -1 ? 0 : idx + 1;
}

function findLineEnd(text: string, pos: number): number {
  const idx = text.indexOf('\n', Math.max(0, Math.min(pos, text.length)));
  return idx === -1 ? text.length : idx;
}

function stripAllBlockPrefixes(trimmed: string): string {
  return trimmed
    .replace(/^#{1,6}\s+/, '')
    .replace(/^[-*+]\s+\[[ xX]\]\s+/, '')
    .replace(/^[-*+]\s+/, '')
    .replace(/^\d+\.\s+/, '')
    .replace(/^>\s?/, '');
}

function isInsideDelimiter(line: string, relCursor: number, delim: string): boolean {
  let idx = 0;
  while (idx < line.length) {
    const open = line.indexOf(delim, idx);
    if (open === -1) break;
    const close = line.indexOf(delim, open + delim.length);
    if (close === -1) break;
    if (relCursor >= open + delim.length && relCursor <= close) return true;
    idx = close + delim.length;
  }
  return false;
}

function isInsideSingleAsterisk(line: string, relCursor: number): boolean {
  const re = /(?<!\*)\*(?!\*)([^*\n]+)(?<!\*)\*(?!\*)/g;
  for (const m of line.matchAll(re)) {
    const s = m.index ?? 0;
    const e = s + m[0].length - 1;
    if (relCursor >= s + 1 && relCursor <= e) return true;
  }
  return false;
}

interface CodeBlockSpan {
  outerStart: number;
  outerEnd: number;
  innerStart: number;
  innerEnd: number;
  languageId: string;
}

function findEnclosingCodeBlock(text: string, cursor: number): CodeBlockSpan | null {
  let lineStart = 0;
  let openStart = -1;
  let innerStart = -1;
  let openLang = '';

  while (lineStart <= text.length) {
    const nl = text.indexOf('\n', lineStart);
    const lineEnd = nl === -1 ? text.length : nl;
    const trimmed = text.slice(lineStart, lineEnd).trimStart();
    if (trimmed.startsWith('```')) {
      if (openStart === -1) {
        openStart = lineStart;
        innerStart = nl === -1 ? lineEnd : nl + 1;
        openLang = trimmed.slice(3).trim().toLowerCase();
      } else {
        const innerEnd = Math.max(innerStart, lineStart - 1);
        if (cursor >= openStart && cursor <= lineEnd) {
          return { outerStart: openStart, outerEnd: lineEnd, innerStart, innerEnd, languageId: openLang };
        }
        openStart = -1;
        innerStart = -1;
        openLang = '';
      }
    }
    if (nl === -1) break;
    lineStart = nl + 1;
  }
  return null;
}

function findUnclosedCodeBlockLang(text: string, cursor: number): string | null {
  let lineStart = 0;
  let inBlock = false;
  let lang = '';
  while (lineStart <= cursor && lineStart <= text.length) {
    const nl = text.indexOf('\n', lineStart);
    const lineEnd = nl === -1 ? text.length : nl;
    const trimmed = text.slice(lineStart, lineEnd).trimStart();
    if (trimmed.startsWith('```')) {
      inBlock = !inBlock;
      lang = inBlock ? trimmed.slice(3).trim().toLowerCase() : '';
    }
    if (nl === -1) break;
    lineStart = nl + 1;
  }
  return inBlock ? lang : null;
}

export function findDisplayMathBlocks(text: string): DisplayMathBlockInfo[] {
  if (!text || !text.includes('$$')) return [];
  const blocks: DisplayMathBlockInfo[] = [];
  let lineStart = 0;
  let inCode = false;
  let openStart = -1;
  let contentStart = -1;

  while (lineStart <= text.length) {
    const nl = text.indexOf('\n', lineStart);
    const lineEnd = nl === -1 ? text.length : nl;
    const line = text.slice(lineStart, lineEnd);
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      inCode = !inCode;
      openStart = -1;
    } else if (!inCode) {
      if (openStart === -1) {
        if (trimmed.startsWith('$$') && trimmed.endsWith('$$') && trimmed.length >= 4) {
          const first = line.indexOf('$$');
          const last = line.lastIndexOf('$$');
          if (last > first + 1) {
            blocks.push({
              blockStart: lineStart,
              blockEnd: lineEnd,
              latex: line.slice(first + 2, last).trim(),
            });
          }
        } else if (trimmed === '$$') {
          openStart = lineStart;
          contentStart = nl === -1 ? lineEnd : nl + 1;
        }
      } else if (trimmed === '$$') {
        const contentEnd = Math.max(contentStart, lineStart - 1);
        blocks.push({
          blockStart: openStart,
          blockEnd: lineEnd,
          latex: text.slice(contentStart, contentEnd).trim(),
        });
        openStart = -1;
        contentStart = -1;
      }
    }

    if (nl === -1) break;
    lineStart = nl + 1;
  }
  return blocks;
}

export function findActiveMathExpression(text: string, cursor: number): ActiveMathExpression | null {
  if (!text || !text.includes('$')) return null;
  const c = Math.max(0, Math.min(cursor, text.length));

  for (const b of findDisplayMathBlocks(text)) {
    if (c >= b.blockStart && c <= b.blockEnd) {
      return { latex: b.latex, isBlock: true, rangeStart: b.blockStart, rangeEnd: b.blockEnd };
    }
  }

  const lineStart = findLineStart(text, c);
  const lineEnd = findLineEnd(text, c);
  const line = text.slice(lineStart, lineEnd);
  const rel = c - lineStart;
  const re = /(?<!\$)\$(?!\$)([^$\n]*)(?<!\$)\$(?!\$)/g;
  for (const m of line.matchAll(re)) {
    const s = m.index ?? 0;
    const e = s + m[0].length;
    if (rel >= s + 1 && rel < e) {
      return { latex: m[1].trim(), isBlock: false, rangeStart: lineStart + s, rangeEnd: lineStart + e };
    }
  }
  return null;
}

export function computeActiveFormattingState(text: string, selStart: number): ActiveFormattingState {
  const c = Math.max(0, Math.min(selStart, text.length));
  const lineStart = findLineStart(text, c);
  const lineEnd = findLineEnd(text, c);
  const line = text.slice(lineStart, lineEnd);

  const hm = HEADING_RE.exec(line);
  const cm = CHECKLIST_RE.exec(line);
  const bm = !cm ? BULLET_RE.exec(line) : null;
  const nm = NUMBERED_RE.exec(line);
  const qm = QUOTE_RE.exec(line);
  const rel = Math.max(0, Math.min(c - lineStart, line.length));

  const enc = findEnclosingCodeBlock(text, c);
  const unclosedLang = enc ? null : findUnclosedCodeBlockLang(text, c);
  const isCodeBlock = enc !== null || unclosedLang !== null;
  const codeBlockLanguage = enc ? enc.languageId : unclosedLang;

  const activeMath = !isCodeBlock ? findActiveMathExpression(text, c) : null;
  const activeWikiLinkQuery = !isCodeBlock && !activeMath ? findActiveWikiLinkQuery(text, c) : null;
  const activeWebLink = !isCodeBlock && !activeMath && !activeWikiLinkQuery ? findWebLinkAtOffset(text, c) : null;
  const activeDate =
    !isCodeBlock && !activeMath && !activeWikiLinkQuery && !activeWebLink
      ? findDateMentionAtOffset(text, c)
      : null;

  return {
    headingLevel: hm ? hm[1].length : 0,
    isBullet: Boolean(bm),
    isNumbered: Boolean(nm),
    isChecklist: Boolean(cm),
    isChecked: Boolean(cm && cm[2].toLowerCase() === 'x'),
    isQuote: Boolean(qm),
    isBold: isInsideDelimiter(line, rel, '**'),
    isItalic: isInsideSingleAsterisk(line, rel),
    isStrikethrough: isInsideDelimiter(line, rel, '~~'),
    isInlineCode: isInsideDelimiter(line, rel, '`'),
    isCodeBlock,
    codeBlockLanguage,
    activeMath,
    activeWikiLinkQuery,
    activeWebLink,
    activeDate,
  };
}

function wrapSelection(text: string, selStart: number, selEnd: number, open: string, close: string): EditResult {
  const s = Math.max(0, Math.min(Math.min(selStart, selEnd), text.length));
  const e = Math.max(s, Math.min(Math.max(selStart, selEnd), text.length));
  if (s === e) {
    if (
      s >= open.length &&
      s + close.length <= text.length &&
      text.slice(s - open.length, s) === open &&
      text.slice(s, s + close.length) === close
    ) {
      const next = text.slice(0, s - open.length) + text.slice(s + close.length);
      return { text: next, selStart: s - open.length, selEnd: s - open.length };
    }
    const next = text.slice(0, s) + open + close + text.slice(e);
    return { text: next, selStart: s + open.length, selEnd: s + open.length };
  }
  const selected = text.slice(s, e);
  if (selected.startsWith(open) && selected.endsWith(close) && selected.length >= open.length + close.length) {
    const inner = selected.slice(open.length, selected.length - close.length);
    return { text: text.slice(0, s) + inner + text.slice(e), selStart: s, selEnd: s + inner.length };
  }
  if (
    s >= open.length &&
    e + close.length <= text.length &&
    text.slice(s - open.length, s) === open &&
    text.slice(e, e + close.length) === close
  ) {
    const next = text.slice(0, s - open.length) + selected + text.slice(e + close.length);
    return { text: next, selStart: s - open.length, selEnd: s - open.length + selected.length };
  }
  const wrapped = open + selected + close;
  return { text: text.slice(0, s) + wrapped + text.slice(e), selStart: s + wrapped.length, selEnd: s + wrapped.length };
}

export function applyCodeBlockWithLanguage(
  text: string,
  selStart: number,
  selEnd: number,
  languageId: string
): EditResult {
  const clean = languageId.trim().toLowerCase();
  const s = Math.max(0, Math.min(Math.min(selStart, selEnd), text.length));
  const e = Math.max(s, Math.min(Math.max(selStart, selEnd), text.length));

  const enc = findEnclosingCodeBlock(text, s);
  if (enc) {
    const openEnd = findLineEnd(text, enc.outerStart);
    const newFence = '```' + clean;
    const delta = newFence.length - (openEnd - enc.outerStart);
    const next = text.slice(0, enc.outerStart) + newFence + text.slice(openEnd);
    const c = s <= openEnd ? Math.min(next.length, enc.outerStart + newFence.length + 1) : Math.max(0, Math.min(next.length, s + delta));
    return { text: next, selStart: c, selEnd: c };
  }

  const openFence = '```' + clean;
  if (s !== e) {
    const selected = text.slice(s, e);
    const lead = s > 0 && text[s - 1] !== '\n' ? '\n' : '';
    const trail = e < text.length && text[e] !== '\n' ? '\n' : '';
    const rep = `${lead}${openFence}\n${selected}\n\`\`\`${trail}`;
    const next = text.slice(0, s) + rep + text.slice(e);
    const c = s + lead.length + openFence.length + 1 + selected.length;
    return { text: next, selStart: c, selEnd: c };
  }

  const ls = findLineStart(text, s);
  const le = findLineEnd(text, s);
  const line = text.slice(ls, le);
  if (!line.trim()) {
    const rep = `${openFence}\n\n\`\`\``;
    const next = text.slice(0, ls) + rep + text.slice(le);
    const c = ls + openFence.length + 1;
    return { text: next, selStart: c, selEnd: c };
  }
  const rep = `${openFence}\n${line}\n\`\`\``;
  const next = text.slice(0, ls) + rep + text.slice(le);
  const c = Math.max(ls + openFence.length + 1, Math.min(s + openFence.length + 1, ls + openFence.length + 1 + line.length));
  return { text: next, selStart: c, selEnd: c };
}

export function applyMarkdownAction(
  text: string,
  selStart: number,
  selEnd: number,
  action: MarkdownAction
): EditResult {
  const s = Math.max(0, Math.min(Math.min(selStart, selEnd), text.length));
  const e = Math.max(s, Math.min(Math.max(selStart, selEnd), text.length));
  const ls = findLineStart(text, s);
  const le = findLineEnd(text, s);
  const line = text.slice(ls, le);

  const replaceLine = (newLine: string): EditResult => {
    const delta = newLine.length - line.length;
    const next = text.slice(0, ls) + newLine + text.slice(le);
    const c = Math.max(ls, Math.min(ls + newLine.length, s + delta));
    return { text: next, selStart: c, selEnd: c };
  };

  switch (action) {
    case 'H1':
    case 'H2':
    case 'H3': {
      const level = action === 'H1' ? 1 : action === 'H2' ? 2 : 3;
      const prefix = '#'.repeat(level) + ' ';
      const m = HEADING_RE.exec(line);
      if (m && m[1].length === level) return replaceLine(m[2]);
      if (m) return replaceLine(prefix + m[2]);
      return replaceLine(prefix + stripAllBlockPrefixes(line.trimStart()));
    }
    case 'BULLET': {
      const indent = line.match(/^\s*/)?.[0] ?? '';
      const trimmed = line.slice(indent.length);
      return replaceLine(trimmed.startsWith('- ') ? indent + trimmed.slice(2) : indent + '- ' + stripAllBlockPrefixes(trimmed));
    }
    case 'QUOTE': {
      const indent = line.match(/^\s*/)?.[0] ?? '';
      const trimmed = line.slice(indent.length);
      return replaceLine(trimmed.startsWith('> ') ? indent + trimmed.slice(2) : indent + '> ' + stripAllBlockPrefixes(trimmed));
    }
    case 'NUMBERED': {
      const m = NUMBERED_RE.exec(line);
      if (m) return replaceLine(m[1] + m[3]);
      const indent = line.match(/^\s*/)?.[0] ?? '';
      const trimmed = line.slice(indent.length);
      let prevNum = 0;
      if (ls > 1) {
        const pls = findLineStart(text, ls - 1);
        const pm = NUMBERED_RE.exec(text.slice(pls, ls - 1));
        if (pm) prevNum = Number(pm[2]);
      }
      return replaceLine(`${indent}${prevNum + 1}. ${stripAllBlockPrefixes(trimmed)}`);
    }
    case 'CHECKLIST': {
      const m = CHECKLIST_RE.exec(line);
      if (m) {
        return replaceLine(m[2] === ' ' ? `${m[1]}- [x] ${m[3]}` : `${m[1]}${m[3]}`);
      }
      const indent = line.match(/^\s*/)?.[0] ?? '';
      const trimmed = line.slice(indent.length);
      return replaceLine(`${indent}- [ ] ${stripAllBlockPrefixes(trimmed)}`);
    }
    case 'BOLD': return wrapSelection(text, s, e, '**', '**');
    case 'ITALIC': return wrapSelection(text, s, e, '*', '*');
    case 'STRIKETHROUGH': return wrapSelection(text, s, e, '~~', '~~');
    case 'INLINE_CODE': return wrapSelection(text, s, e, '`', '`');
    case 'CODE_BLOCK': {
      if (s === e) {
        const enc = findEnclosingCodeBlock(text, s);
        if (enc) {
          const inner = text.slice(enc.innerStart, enc.innerEnd);
          const next = text.slice(0, enc.outerStart) + inner + text.slice(enc.outerEnd);
          const c = Math.max(enc.outerStart, Math.min(enc.outerStart + inner.length, s - (enc.innerStart - enc.outerStart)));
          return { text: next, selStart: c, selEnd: c };
        }
      }
      return applyCodeBlockWithLanguage(text, s, e, '');
    }
    case 'DIVIDER': {
      const prefix = e > 0 && text[e - 1] !== '\n' ? '\n\n' : '\n';
      const ins = `${prefix}---\n\n`;
      const next = text.slice(0, e) + ins + text.slice(e);
      return { text: next, selStart: e + ins.length, selEnd: e + ins.length };
    }
    case 'INDENT':
      return replaceLine('  ' + line);
    case 'OUTDENT': {
      if (line.startsWith('  ')) return replaceLine(line.slice(2));
      if (line.startsWith(' ') || line.startsWith('\t')) return replaceLine(line.slice(1));
      return { text, selStart: s, selEnd: e };
    }
  }
}

export function toggleCheckboxAtLineStart(text: string, lineStart: number): string {
  const le = findLineEnd(text, lineStart);
  const line = text.slice(lineStart, le);
  const m = CHECKLIST_RE.exec(line);
  if (!m) return text;
  const bullet = line[m[1].length] ?? '-';
  const toggled = m[2].toLowerCase() === 'x' ? ' ' : 'x';
  return text.slice(0, lineStart) + `${m[1]}${bullet} [${toggled}] ${m[3]}` + text.slice(le);
}

export function replaceOrInsertMathEquation(
  text: string,
  selStart: number,
  selEnd: number,
  rawLatex: string,
  isBlock: boolean
): EditResult {
  const clean = rawLatex.trim();
  if (!clean) return { text, selStart, selEnd };
  const s = Math.max(0, Math.min(Math.min(selStart, selEnd), text.length));
  const e = Math.max(s, Math.min(Math.max(selStart, selEnd), text.length));
  const existing = findActiveMathExpression(text, s);
  const rs = existing ? existing.rangeStart : s;
  const re = existing ? existing.rangeEnd : e;

  if (isBlock) {
    const lead = rs > 0 && text[rs - 1] !== '\n' ? '\n' : '';
    const rep = `${lead}$$\n${clean}\n$$\n`;
    const next = text.slice(0, rs) + rep + text.slice(re);
    const c = rs + rep.length;
    return { text: next, selStart: c, selEnd: c };
  }
  const single = clean.replace(/\n/g, ' ').replace(/\s+/g, ' ');
  const trail = re < text.length && !/\s/.test(text[re]) ? ' ' : '';
  const rep = `$${single}$${trail}`;
  const next = text.slice(0, rs) + rep + text.slice(re);
  const c = rs + rep.length;
  return { text: next, selStart: c, selEnd: c };
}

export function handleSmartEnter(text: string, selStart: number, selEnd: number): EditResult | null {
  if (selStart !== selEnd) return null;
  const ls = findLineStart(text, selStart);
  const lineBefore = text.slice(ls, selStart);
  const le = findLineEnd(text, selStart);
  if (selStart !== le) return null;

  const cm = CHECKLIST_RE.exec(lineBefore);
  if (cm) {
    if (!cm[3].trim()) {
      const next = text.slice(0, ls) + text.slice(le);
      return { text: next, selStart: ls, selEnd: ls };
    }
    const ins = `\n${cm[1]}- [ ] `;
    return { text: text.slice(0, selStart) + ins + text.slice(selStart), selStart: selStart + ins.length, selEnd: selStart + ins.length };
  }
  const bm = BULLET_RE.exec(lineBefore);
  if (bm) {
    if (!bm[2].trim()) {
      const next = text.slice(0, ls) + text.slice(le);
      return { text: next, selStart: ls, selEnd: ls };
    }
    const ins = `\n${bm[1]}- `;
    return { text: text.slice(0, selStart) + ins + text.slice(selStart), selStart: selStart + ins.length, selEnd: selStart + ins.length };
  }
  const nm = NUMBERED_RE.exec(lineBefore);
  if (nm) {
    if (!nm[3].trim()) {
      const next = text.slice(0, ls) + text.slice(le);
      return { text: next, selStart: ls, selEnd: ls };
    }
    const ins = `\n${nm[1]}${Number(nm[2]) + 1}. `;
    return { text: text.slice(0, selStart) + ins + text.slice(selStart), selStart: selStart + ins.length, selEnd: selStart + ins.length };
  }
  const qm = QUOTE_RE.exec(lineBefore);
  if (qm) {
    if (!qm[2].trim()) {
      const next = text.slice(0, ls) + text.slice(le);
      return { text: next, selStart: ls, selEnd: ls };
    }
    const ins = `\n${qm[1]}> `;
    return { text: text.slice(0, selStart) + ins + text.slice(selStart), selStart: selStart + ins.length, selEnd: selStart + ins.length };
  }
  return null;
}

export function stripMarkdownForPreview(raw: string): string {
  if (!raw.trim()) return '';
  return raw
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('```') && !/^[-*_]{3,}$/.test(l))
    .slice(0, 4)
    .map((line) =>
      line
        .replace(/^#{1,6}\s+/, '')
        .replace(/^[-*+]\s+\[[ xX]\]\s+/, '☐ ')
        .replace(/^[-*+]\s+/, '• ')
        .replace(/^>\s?/, '')
        .replace(/\*\*\*(.+?)\*\*\*/g, '$1')
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/\*(.+?)\*/g, '$1')
        .replace(/~~(.+?)~~/g, '$1')
        .replace(/`(.+?)`/g, '$1')
        .replace(/\[\[([^\]|\n]+?)\|([^\]\n]+?)\]\]/g, '$2')
        .replace(/\[\[([^\]\n]+?)\]\]/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/(?<![\w@])(!?@\d{4}-\d{2}-\d{2})(?![\w-])/g, (tok) => {
          const day = parseDateToken(tok);
          if (!day) return tok;
          const label = formatDisplayDate(day);
          return isReminderToken(tok) ? `🔔 ${label}` : label;
        })
    )
    .join('  ·  ')
    .slice(0, 180);
}
