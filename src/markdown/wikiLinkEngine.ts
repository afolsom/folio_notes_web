import type { ActiveTableCell } from '../data/vaultModels';

export interface WikiLinkSpan {
  start: number;
  end: number;
  targetTitle: string;
  displayLabel: string;
  labelStart: number;
  labelEnd: number;
}

export interface ActiveWikiLinkQuery {
  openBracketStart: number;
  replaceEnd: number;
  query: string;
}

export interface WikiLinkDraft {
  initialQuery: string;
  selectedText: string;
  replaceStart: number;
  replaceEnd: number;
  hasSelection: boolean;
  activeTableCell?: ActiveTableCell | null;
}

export function normalizeWikiTitle(raw: string): string {
  return raw
    .trim()
    .replace(/\.md$/i, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function findInlineCodeRanges(line: string): Array<[number, number]> {
  if (!line.includes('`')) return [];
  const ranges: Array<[number, number]> = [];
  let idx = 0;
  while (idx < line.length) {
    const open = line.indexOf('`', idx);
    if (open === -1) break;
    const close = line.indexOf('`', open + 1);
    if (close === -1) break;
    ranges.push([open, close]);
    idx = close + 1;
  }
  return ranges;
}

export function findWikiLinks(text: string): WikiLinkSpan[] {
  if (text.length < 5 || !text.includes('[[')) return [];
  const results: WikiLinkSpan[] = [];
  let lineStart = 0;
  let inCodeBlock = false;

  while (lineStart <= text.length) {
    const nl = text.indexOf('\n', lineStart);
    const lineEnd = nl === -1 ? text.length : nl;
    const line = text.slice(lineStart, lineEnd);

    if (line.trimStart().startsWith('```')) {
      inCodeBlock = !inCodeBlock;
    } else if (!inCodeBlock && line.includes('[[')) {
      const codeRanges = findInlineCodeRanges(line);
      const rx = /\[\[([^\]|\n]+?)(?:\|([^\]\n]+?))?\]\]/g;
      for (const m of line.matchAll(rx)) {
        const s = m.index ?? 0;
        const e = s + m[0].length;
        if (codeRanges.some(([cs, ce]) => s >= cs && e <= ce + 1)) continue;
        const rawTarget = m[1];
        const rawAlias = m[2];
        const target = rawTarget.trim();
        if (!target) continue;
        const displayRaw = rawAlias ?? rawTarget;
        const display = displayRaw.trim() || target;
        const displayOffset = rawAlias !== undefined ? m[0].indexOf('|') + 1 : 2;
        results.push({
          start: lineStart + s,
          end: lineStart + e,
          targetTitle: target,
          displayLabel: display,
          labelStart: lineStart + s + displayOffset,
          labelEnd: lineStart + s + displayOffset + displayRaw.length,
        });
      }
    }

    if (nl === -1) break;
    lineStart = nl + 1;
  }
  return results;
}

export function findActiveWikiLinkQuery(text: string, cursor: number): ActiveWikiLinkQuery | null {
  if (text.length < 2) return null;
  const clamped = Math.max(0, Math.min(cursor, text.length));
  const prevNl = clamped === 0 ? -1 : text.lastIndexOf('\n', clamped - 1);
  const lineStart = prevNl === -1 ? 0 : prevNl + 1;
  const nextNl = text.indexOf('\n', clamped);
  const lineEnd = nextNl === -1 ? text.length : nextNl;
  const before = text.slice(lineStart, clamped);

  const openRel = before.lastIndexOf('[[');
  if (openRel === -1) return null;
  const afterOpen = before.slice(openRel + 2);
  if (afterOpen.includes(']]') || afterOpen.includes(']') || afterOpen.includes('|')) {
    return null;
  }

  const after = text.slice(clamped, lineEnd);
  const closeRel = after.indexOf(']]');
  const nextOpenRel = after.indexOf('[[');
  const hasImmediateClose =
    closeRel !== -1 && (nextOpenRel === -1 || closeRel < nextOpenRel) && !after.slice(0, closeRel).includes(']');

  return {
    openBracketStart: lineStart + openRel,
    replaceEnd: hasImmediateClose ? clamped + closeRel + 2 : clamped,
    query: afterOpen,
  };
}

export function insertOrCompleteWikiLink(
  text: string,
  selStart: number,
  selEnd: number,
  targetTitle: string,
  alias?: string | null
): { text: string; cursor: number } {
  const cleanTarget = targetTitle.trim();
  if (!cleanTarget) return { text, cursor: selEnd };

  const min = Math.max(0, Math.min(Math.min(selStart, selEnd), text.length));
  const max = Math.max(min, Math.min(Math.max(selStart, selEnd), text.length));
  const activeQuery = min === max ? findActiveWikiLinkQuery(text, min) : null;
  const cleanAlias =
    alias && alias.trim() && alias.trim().toLowerCase() !== cleanTarget.toLowerCase()
      ? alias.trim()
      : null;

  let linkToken = `[[${cleanTarget}]]`;
  if (cleanAlias) {
    linkToken = `[[${cleanTarget}|${cleanAlias}]]`;
  } else if (!activeQuery && min !== max) {
    const selected = text.slice(min, max).trim();
    if (
      selected &&
      !selected.includes('\n') &&
      !selected.includes('[[') &&
      !selected.includes(']]') &&
      selected.toLowerCase() !== cleanTarget.toLowerCase()
    ) {
      linkToken = `[[${cleanTarget}|${selected}]]`;
    }
  }

  const replaceStart = activeQuery ? activeQuery.openBracketStart : min;
  const replaceEnd = activeQuery ? activeQuery.replaceEnd : max;
  const nextChar = text[replaceEnd];
  const needsSpace =
    replaceEnd < text.length && !/\s/.test(nextChar) && !['.', ',', ';', ':', '!', '?', ')', ']'].includes(nextChar);
  const insertion = needsSpace ? `${linkToken} ` : linkToken;
  const updated = text.slice(0, replaceStart) + insertion + text.slice(replaceEnd);
  return { text: updated, cursor: replaceStart + insertion.length };
}

export function prepareWikiLinkDraft(
  text: string,
  selStart: number,
  selEnd: number,
  activeTableCell: ActiveTableCell | null = null
): WikiLinkDraft {
  const min = Math.max(0, Math.min(Math.min(selStart, selEnd), text.length));
  const max = Math.max(min, Math.min(Math.max(selStart, selEnd), text.length));

  if (min !== max) {
    let ts = min;
    let te = max;
    while (ts < te && /\s/.test(text[ts])) ts++;
    while (te > ts && /\s/.test(text[te - 1])) te--;
    const cleanSelected = text.slice(ts, te).replace(/\s+/g, ' ').trim();
    const sanitizedQuery = cleanSelected.replace(/\[\[|\]\]/g, '').replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
    if (cleanSelected) {
      return {
        initialQuery: sanitizedQuery,
        selectedText: cleanSelected,
        replaceStart: ts,
        replaceEnd: te,
        hasSelection: true,
        activeTableCell,
      };
    }
  }

  const activeQuery = findActiveWikiLinkQuery(text, min);
  if (activeQuery) {
    return {
      initialQuery: activeQuery.query,
      selectedText: '',
      replaceStart: activeQuery.openBracketStart,
      replaceEnd: activeQuery.replaceEnd,
      hasSelection: false,
      activeTableCell,
    };
  }

  return {
    initialQuery: '',
    selectedText: '',
    replaceStart: min,
    replaceEnd: max,
    hasSelection: false,
    activeTableCell,
  };
}

export function applyWikiLink(
  text: string,
  targetTitle: string,
  draft: WikiLinkDraft
): { text: string; cursor: number } {
  const cleanTarget = targetTitle.trim();
  if (!cleanTarget) return { text, cursor: draft.replaceEnd };
  const s = Math.max(0, Math.min(draft.replaceStart, text.length));
  const e = Math.max(s, Math.min(draft.replaceEnd, text.length));
  const cleanSelected = draft.selectedText.trim().replace(/\s+/g, ' ');
  const useAlias =
    draft.hasSelection &&
    cleanSelected.length > 0 &&
    !cleanSelected.includes('[[') &&
    !cleanSelected.includes(']]') &&
    !cleanSelected.includes('|') &&
    normalizeWikiTitle(cleanSelected) !== normalizeWikiTitle(cleanTarget);

  const linkToken = useAlias ? `[[${cleanTarget}|${cleanSelected}]]` : `[[${cleanTarget}]]`;
  const nextChar = text[e];
  const needsSpace =
    e < text.length && !/\s/.test(nextChar) && !['.', ',', ';', ':', '!', '?', ')', ']'].includes(nextChar);
  const insertion = needsSpace ? `${linkToken} ` : linkToken;
  const updated = text.slice(0, s) + insertion + text.slice(e);
  return { text: updated, cursor: s + insertion.length };
}

function cleanContextSnippet(line: string): string {
  return line
    .replace(/^#{1,6}\s+/, '')
    .replace(/^[-*+]\s+\[[ xX]\]\s+/, '')
    .replace(/^[-*+]\s+/, '')
    .replace(/^\d+\.\s+/, '')
    .replace(/^>\s?/, '')
    .replace(/\[\[([^\]|\n]+?)\|([^\]\n]+?)\]\]/g, '$2')
    .replace(/\[\[([^\]\n]+?)\]\]/g, '$1')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .trim()
    .slice(0, 160);
}

export function extractBacklinkContexts(sourceText: string, targetNoteTitle: string): string[] {
  const norm = normalizeWikiTitle(targetNoteTitle);
  if (!norm || !sourceText.includes('[[')) return [];
  const links = findWikiLinks(sourceText).filter((l) => normalizeWikiTitle(l.targetTitle) === norm);
  if (links.length === 0) return [];
  const seen = new Set<number>();
  const snippets: string[] = [];
  for (const link of links) {
    const prevNl = link.start === 0 ? -1 : sourceText.lastIndexOf('\n', link.start - 1);
    const lineStart = prevNl === -1 ? 0 : prevNl + 1;
    if (seen.has(lineStart)) continue;
    seen.add(lineStart);
    const nextNl = sourceText.indexOf('\n', link.end);
    const lineEnd = nextNl === -1 ? sourceText.length : nextNl;
    const cleaned = cleanContextSnippet(sourceText.slice(lineStart, lineEnd).trim());
    if (cleaned) snippets.push(cleaned);
    if (snippets.length >= 3) break;
  }
  return snippets;
}

export function countBacklinkMentions(sourceText: string, targetNoteTitle: string): number {
  const norm = normalizeWikiTitle(targetNoteTitle);
  if (!norm || !sourceText.includes('[[')) return 0;
  return findWikiLinks(sourceText).filter((l) => normalizeWikiTitle(l.targetTitle) === norm).length;
}

export function rewriteWikiLinksForRename(
  sourceText: string,
  oldTitle: string,
  newTitle: string
): string {
  const normOld = normalizeWikiTitle(oldTitle);
  const cleanNew = newTitle.trim();
  if (!normOld || !cleanNew || !sourceText.includes('[[')) return sourceText;
  const matches = findWikiLinks(sourceText).filter((l) => normalizeWikiTitle(l.targetTitle) === normOld);
  if (matches.length === 0) return sourceText;

  let out = sourceText;
  for (let i = matches.length - 1; i >= 0; i--) {
    const link = matches[i];
    const slice = sourceText.slice(link.start, link.end);
    const pipeIdx = slice.indexOf('|');
    const replacement =
      pipeIdx !== -1 ? `[[${cleanNew}|${slice.slice(pipeIdx + 1, slice.length - 2)}]]` : `[[${cleanNew}]]`;
    out = out.slice(0, link.start) + replacement + out.slice(link.end);
  }
  return out;
}
