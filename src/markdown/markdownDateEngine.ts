import {
  dayKey,
  formatDayMediumLabel,
  parseIsoDate,
  todayCalendarDay,
  type CalendarDay,
} from '../daily/dailyNotesEngine';
import type { ActiveTableCell } from '../data/vaultModels';
import { BARE_URL_SOURCE } from './markdownLinkEngine';

export interface DateMentionSpan {
  start: number;
  end: number;
  day: CalendarDay;
  isoDate: string;
  displayLabel: string;
  isReminder: boolean;
}

export interface DatePickerDraft {
  initialDay: CalendarDay;
  isEditingExisting: boolean;
  replaceStart: number;
  replaceEnd: number;
  isReminder: boolean;
  activeTableCell?: ActiveTableCell | null;
}

function rangesOverlap(a: [number, number], b: [number, number]): boolean {
  return a[0] <= b[1] && b[0] <= a[1];
}

export function isReminderToken(rawToken: string): boolean {
  return rawToken.startsWith('!@');
}

export function parseDateToken(rawToken: string): CalendarDay | null {
  let iso = '';
  if (rawToken.startsWith('!@') && rawToken.length === 12) iso = rawToken.slice(2);
  else if (rawToken.startsWith('@') && rawToken.length === 11) iso = rawToken.slice(1);
  else return null;
  return parseIsoDate(iso);
}

export function formatDateToken(day: CalendarDay, isReminder = false): string {
  return isReminder ? `!@${dayKey(day)}` : `@${dayKey(day)}`;
}

export function formatDisplayDate(day: CalendarDay): string {
  return formatDayMediumLabel(day);
}

export function findDateMentions(text: string): DateMentionSpan[] {
  if (text.length < 11 || !text.includes('@')) return [];
  const results: DateMentionSpan[] = [];
  let lineStart = 0;
  let inCodeBlock = false;

  while (lineStart <= text.length) {
    const nl = text.indexOf('\n', lineStart);
    const lineEnd = nl === -1 ? text.length : nl;
    const line = text.slice(lineStart, lineEnd);

    if (line.trimStart().startsWith('```')) {
      inCodeBlock = !inCodeBlock;
    } else if (!inCodeBlock && line.includes('@')) {
      const blocked: Array<[number, number]> = [];
      for (const rx of [
        /`([^`\n]+)`/g,
        /\[\[([^\]|\n]+?)(?:\|([^\]\n]+?))?\]\]/g,
        /!\[[^\]\n]*\]\([^)\n]+\)/g,
        /(?<!!)\[([^\]\n]+)\]\(([^)\n]+)\)/g,
        /(?<!\$)\$(?!\$|\s)([^$\n]+?)(?<!\s)\$(?!\$)/g,
        new RegExp(BARE_URL_SOURCE, 'g'),
      ]) {
        for (const m of line.matchAll(rx)) {
          const s = m.index ?? 0;
          blocked.push([s, s + m[0].length - 1]);
        }
      }

      const inlineDateRegex = /(?<![\w@])(!?@\d{4}-\d{2}-\d{2})(?![\w-])/g;
      for (const m of line.matchAll(inlineDateRegex)) {
        const s = m.index ?? 0;
        const e = s + m[0].length - 1;
        if (blocked.some((b) => rangesOverlap([s, e], b))) continue;
        const rawToken = m[1];
        const day = parseDateToken(rawToken);
        if (!day) continue;
        results.push({
          start: lineStart + s,
          end: lineStart + e + 1,
          day,
          isoDate: dayKey(day),
          displayLabel: formatDisplayDate(day),
          isReminder: isReminderToken(rawToken),
        });
      }
    }

    if (nl === -1) break;
    lineStart = nl + 1;
  }

  return results;
}

export function extractReminderIsoDates(body: string): string[] {
  if (body.length < 12 || !body.includes('!@')) return [];
  const set = new Set<string>();
  for (const mention of findDateMentions(body)) {
    if (mention.isReminder) set.add(mention.isoDate);
  }
  return Array.from(set).sort();
}

export function findDateMentionAtOffset(text: string, offset: number): DateMentionSpan | null {
  const clamped = Math.max(0, Math.min(offset, text.length));
  return findDateMentions(text).find((m) => clamped >= m.start && clamped <= m.end) ?? null;
}

export function prepareDateDraft(
  text: string,
  selStart: number,
  selEnd: number,
  options?: {
    activeTableCell?: ActiveTableCell | null;
    today?: CalendarDay;
    defaultIsReminder?: boolean;
  }
): DatePickerDraft {
  const min = Math.max(0, Math.min(Math.min(selStart, selEnd), text.length));
  const max = Math.max(min, Math.min(Math.max(selStart, selEnd), text.length));
  const today = options?.today ?? todayCalendarDay();
  const defaultIsReminder = options?.defaultIsReminder ?? false;

  const mentions = findDateMentions(text);
  const existing =
    min === max
      ? mentions.find((m) => min >= m.start && min <= m.end)
      : mentions.find((m) => min >= m.start && max <= m.end);

  if (existing) {
    return {
      initialDay: existing.day,
      isEditingExisting: true,
      replaceStart: existing.start,
      replaceEnd: existing.end,
      isReminder: existing.isReminder,
      activeTableCell: options?.activeTableCell ?? null,
    };
  }

  if (min !== max) {
    const selectedDay = parseIsoDate(text.slice(min, max));
    if (selectedDay) {
      return {
        initialDay: selectedDay,
        isEditingExisting: true,
        replaceStart: min,
        replaceEnd: max,
        isReminder: defaultIsReminder,
        activeTableCell: options?.activeTableCell ?? null,
      };
    }
  }

  return {
    initialDay: today,
    isEditingExisting: false,
    replaceStart: min,
    replaceEnd: max,
    isReminder: defaultIsReminder,
    activeTableCell: options?.activeTableCell ?? null,
  };
}

export function applyDateMention(
  text: string,
  day: CalendarDay,
  replaceStart: number,
  replaceEnd: number,
  isReminder = false
): { text: string; cursor: number } {
  const s = Math.max(0, Math.min(replaceStart, text.length));
  const e = Math.max(s, Math.min(replaceEnd, text.length));
  const token = formatDateToken(day, isReminder);
  const isFresh = s === e;
  const needsLead =
    isFresh && s > 0 && !/\s/.test(text[s - 1]) && !['(', '[', '|', '>', '*'].includes(text[s - 1]);
  const needsTrail =
    isFresh &&
    e < text.length &&
    !/\s/.test(text[e]) &&
    !['.', ',', ';', ':', '!', '?', ')', ']', '|'].includes(text[e]);
  const replacement = `${needsLead ? ' ' : ''}${token}${needsTrail ? ' ' : ''}`;
  const updated = text.slice(0, s) + replacement + text.slice(e);
  return { text: updated, cursor: s + replacement.length };
}
