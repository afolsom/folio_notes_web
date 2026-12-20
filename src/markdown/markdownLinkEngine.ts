export interface WebLinkSpan {
  start: number;
  end: number;
  label: string;
  url: string;
  labelStart: number;
  labelEnd: number;
  isMarkdownLink: boolean;
}

export interface WebLinkDraft {
  initialName: string;
  initialUrl: string;
  isEditingExisting: boolean;
  replaceStart: number;
  replaceEnd: number;
}

export const BARE_URL_SOURCE = '(?:https?:\\/\\/|www\\.)[^\\s<>"]+';

const SCHEME_PREFIX_REGEX = /^([a-zA-Z][a-zA-Z0-9+.-]*):(.*)$/;
const LOCALHOST_WITH_PORT_REGEX = /^localhost(?::\d+)?(?:[/?#].*)?$/i;
const DOMAIN_AUTHORITY_REGEX = /^[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(?::\d+)?$/;
const LOCALHOST_AUTH_REGEX = /^localhost(?::\d+)?$/i;

function rangesOverlap(a: [number, number], b: [number, number]): boolean {
  return a[0] <= b[1] && b[0] <= a[1];
}

export function normalizeBrowserUrl(raw: string): string | null {
  let trimmed = raw.trim();
  if (trimmed.startsWith('<') && trimmed.endsWith('>') && trimmed.length >= 2) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  if (!trimmed || /\s/.test(trimmed)) return null;

  if (/^https:\/\//i.test(trimmed)) {
    const rest = trimmed.slice(8);
    if (!rest || rest.startsWith('/')) return null;
    return `https://${rest}`;
  }
  if (/^http:\/\//i.test(trimmed)) {
    const rest = trimmed.slice(7);
    if (!rest || rest.startsWith('/')) return null;
    return `http://${rest}`;
  }

  if (trimmed.includes('://')) return null;

  if (!LOCALHOST_WITH_PORT_REGEX.test(trimmed) && SCHEME_PREFIX_REGEX.test(trimmed)) {
    return null;
  }

  const authority = trimmed.split('/')[0].split('?')[0].split('#')[0];
  if (!LOCALHOST_AUTH_REGEX.test(authority) && !DOMAIN_AUTHORITY_REGEX.test(authority)) {
    return null;
  }

  return `https://${trimmed}`;
}

export function trimBareUrlEnd(line: string, start: number, rawEnd: number): number {
  let end = Math.max(start, Math.min(rawEnd, line.length));
  while (end > start) {
    const ch = line[end - 1];
    let shouldTrim = false;
    if (ch === '.' || ch === ',' || ch === ';' || ch === ':' || ch === '!' || ch === '?' || ch === "'" || ch === '"' || ch === ']' || ch === '>') {
      shouldTrim = true;
    } else if (ch === ')') {
      const slice = line.slice(start, end);
      const opens = (slice.match(/\(/g) ?? []).length;
      const closes = (slice.match(/\)/g) ?? []).length;
      shouldTrim = closes > opens;
    }
    if (shouldTrim) end--;
    else break;
  }
  return end;
}

export function findWebLinks(text: string): WebLinkSpan[] {
  if (text.length < 4) return [];
  const results: WebLinkSpan[] = [];
  let lineStart = 0;
  let inCodeBlock = false;

  while (lineStart <= text.length) {
    const nl = text.indexOf('\n', lineStart);
    const lineEnd = nl === -1 ? text.length : nl;
    const line = text.slice(lineStart, lineEnd);

    if (line.trimStart().startsWith('```')) {
      inCodeBlock = !inCodeBlock;
    } else if (!inCodeBlock) {
      const blocked: Array<[number, number]> = [];
      for (const rx of [
        /`([^`\n]+)`/g,
        /\[\[([^\]|\n]+?)(?:\|([^\]\n]+?))?\]\]/g,
        /(?<!\$)\$(?!\$|\s)([^$\n]+?)(?<!\s)\$(?!\$)/g,
        /!\[[^\]\n]*\]\([^)\n]+\)/g,
      ]) {
        for (const m of line.matchAll(rx)) {
          const s = m.index ?? 0;
          blocked.push([s, s + m[0].length - 1]);
        }
      }

      const lineLinks: WebLinkSpan[] = [];
      for (const m of line.matchAll(/(?<!!)\[([^\]\n]+)\]\(([^)\n]+)\)/g)) {
        const s = m.index ?? 0;
        const e = s + m[0].length - 1;
        if (blocked.some((b) => rangesOverlap([s, e], b))) continue;
        const rawLabel = m[1];
        const rawUrl = m[2];
        const normalizedUrl = normalizeBrowserUrl(rawUrl);
        if (!normalizedUrl) continue;
        const labelOffset = m[0].indexOf(rawLabel);
        lineLinks.push({
          start: lineStart + s,
          end: lineStart + e + 1,
          label: rawLabel.trim() || normalizedUrl,
          url: normalizedUrl,
          labelStart: lineStart + s + labelOffset,
          labelEnd: lineStart + s + labelOffset + rawLabel.length,
          isMarkdownLink: true,
        });
        blocked.push([s, e]);
      }

      for (const m of line.matchAll(new RegExp(BARE_URL_SOURCE, 'g'))) {
        const s = m.index ?? 0;
        const trimmedEnd = trimBareUrlEnd(line, s, s + m[0].length);
        if (trimmedEnd <= s) continue;
        if (blocked.some((b) => rangesOverlap([s, trimmedEnd - 1], b))) continue;
        const rawUrl = line.slice(s, trimmedEnd);
        const normalizedUrl = normalizeBrowserUrl(rawUrl);
        if (!normalizedUrl) continue;
        lineLinks.push({
          start: lineStart + s,
          end: lineStart + trimmedEnd,
          label: rawUrl,
          url: normalizedUrl,
          labelStart: lineStart + s,
          labelEnd: lineStart + trimmedEnd,
          isMarkdownLink: false,
        });
        blocked.push([s, trimmedEnd - 1]);
      }

      lineLinks.sort((a, b) => a.start - b.start);
      results.push(...lineLinks);
    }

    if (nl === -1) break;
    lineStart = nl + 1;
  }

  return results;
}

export function findWebLinkAtOffset(text: string, offset: number): WebLinkSpan | null {
  const clamped = Math.max(0, Math.min(offset, text.length));
  return findWebLinks(text).find((s) => clamped >= s.start && clamped <= s.end) ?? null;
}

export function prepareWebLinkDraft(text: string, selStart: number, selEnd: number): WebLinkDraft {
  const min = Math.max(0, Math.min(Math.min(selStart, selEnd), text.length));
  const max = Math.max(min, Math.min(Math.max(selStart, selEnd), text.length));

  if (min === max) {
    const existing = findWebLinkAtOffset(text, min);
    if (existing) {
      return {
        initialName: existing.isMarkdownLink ? existing.label : '',
        initialUrl: existing.url,
        isEditingExisting: true,
        replaceStart: existing.start,
        replaceEnd: existing.end,
      };
    }
    return {
      initialName: '',
      initialUrl: '',
      isEditingExisting: false,
      replaceStart: min,
      replaceEnd: max,
    };
  }

  const enclosing = findWebLinks(text).find((l) => min >= l.start && max <= l.end);
  if (enclosing) {
    return {
      initialName: enclosing.isMarkdownLink ? enclosing.label : '',
      initialUrl: enclosing.url,
      isEditingExisting: true,
      replaceStart: enclosing.start,
      replaceEnd: enclosing.end,
    };
  }

  const selected = text.slice(min, max).trim().replace(/\n/g, ' ');
  if (normalizeBrowserUrl(selected)) {
    return {
      initialName: '',
      initialUrl: selected,
      isEditingExisting: false,
      replaceStart: min,
      replaceEnd: max,
    };
  }
  return {
    initialName: selected,
    initialUrl: '',
    isEditingExisting: false,
    replaceStart: min,
    replaceEnd: max,
  };
}

export function applyWebLink(
  text: string,
  rawName: string,
  rawUrl: string,
  replaceStart: number,
  replaceEnd: number
): { text: string; cursor: number } {
  const normalizedUrl = normalizeBrowserUrl(rawUrl);
  if (!normalizedUrl) return { text, cursor: replaceEnd };
  const cleanName = rawName.replace(/\n/g, ' ').trim().replace(/\[/g, '(').replace(/\]/g, ')');
  const formatted = cleanName ? `[${cleanName}](${normalizedUrl})` : normalizedUrl;
  const s = Math.max(0, Math.min(replaceStart, text.length));
  const e = Math.max(s, Math.min(replaceEnd, text.length));
  const updated = text.slice(0, s) + formatted + text.slice(e);
  return { text: updated, cursor: s + formatted.length };
}
