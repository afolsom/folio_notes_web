import type { NoteRef } from '../data/vaultModels';

export interface CalendarDay {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export interface CalendarMonth {
  year: number;
  month: number; // 1..12
}

export const DAILY_NOTE_LABEL = 'daily note';
export const DEFAULT_DAILY_FOLDER_NAME = 'Daily Notes';
export const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const ISO_DATE_REGEX = /\b(\d{4})-(\d{2})-(\d{2})\b/;

export function dayKey(day: CalendarDay): string {
  const y = String(day.year).padStart(4, '0');
  const m = String(day.month).padStart(2, '0');
  const d = String(day.day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function compareDays(a: CalendarDay, b: CalendarDay): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

export function isSameDay(a: CalendarDay, b: CalendarDay): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

export function dayToDate(day: CalendarDay): Date {
  return new Date(day.year, day.month - 1, day.day, 12, 0, 0, 0);
}

export function dayToMonth(day: CalendarDay): CalendarMonth {
  return { year: day.year, month: day.month };
}

export function formatDayFullHeading(day: CalendarDay): string {
  return dayToDate(day).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDayShortLabel(day: CalendarDay): string {
  return dayToDate(day).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatDayMediumLabel(day: CalendarDay): string {
  return dayToDate(day).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function addDays(day: CalendarDay, delta: number): CalendarDay {
  const dt = dayToDate(day);
  dt.setDate(dt.getDate() + delta);
  return { year: dt.getFullYear(), month: dt.getMonth() + 1, day: dt.getDate() };
}

export function previousMonth(m: CalendarMonth): CalendarMonth {
  return m.month === 1 ? { year: m.year - 1, month: 12 } : { year: m.year, month: m.month - 1 };
}

export function nextMonth(m: CalendarMonth): CalendarMonth {
  return m.month === 12 ? { year: m.year + 1, month: 1 } : { year: m.year, month: m.month + 1 };
}

export function daysInMonth(m: CalendarMonth): number {
  return new Date(m.year, m.month, 0).getDate();
}

export function firstDayOfWeekOffset(m: CalendarMonth): number {
  return new Date(m.year, m.month - 1, 1).getDay();
}

export function formatMonthYear(m: CalendarMonth): string {
  return new Date(m.year, m.month - 1, 1, 12, 0, 0, 0).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
}

export function buildMonthGridCells(m: CalendarMonth): Array<CalendarDay | null> {
  const leading = firstDayOfWeekOffset(m);
  const total = daysInMonth(m);
  const cells: Array<CalendarDay | null> = [];
  for (let i = 0; i < leading; i++) cells.push(null);
  for (let d = 1; d <= total; d++) cells.push({ year: m.year, month: m.month, day: d });
  const rem = cells.length % 7;
  if (rem !== 0) {
    for (let i = 0; i < 7 - rem; i++) cells.push(null);
  }
  return cells;
}

export function todayCalendarDay(): CalendarDay {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

export function calendarDayFromEpoch(epochMillis: number): CalendarDay {
  const dt = new Date(epochMillis > 0 ? epochMillis : Date.now());
  return { year: dt.getFullYear(), month: dt.getMonth() + 1, day: dt.getDate() };
}

export function parseIsoDate(raw: string | null | undefined): CalendarDay | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;
  const match = ISO_DATE_REGEX.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (day > daysInMonth({ year, month })) return null;
  return { year, month, day };
}

export function hasDailyNoteLabel(labels: string[]): boolean {
  return labels.some((l) => l.toLowerCase() === DAILY_NOTE_LABEL);
}

export function resolveDailyNoteDay(note: NoteRef): CalendarDay {
  return (
    parseIsoDate(note.createdDate) ??
    parseIsoDate(note.title) ??
    calendarDayFromEpoch(note.lastModified)
  );
}

export function groupDailyNotesByDay(allNotes: NoteRef[]): Map<string, NoteRef[]> {
  const map = new Map<string, NoteRef[]>();
  for (const note of allNotes) {
    if (!hasDailyNoteLabel(note.labels)) continue;
    const key = dayKey(resolveDailyNoteDay(note));
    const bucket = map.get(key);
    if (bucket) bucket.push(note);
    else map.set(key, [note]);
  }
  for (const [, list] of map) {
    list.sort((a, b) => b.lastModified - a.lastModified);
  }
  return map;
}

export function groupReminderNotesByDay(allNotes: NoteRef[]): Map<string, NoteRef[]> {
  const map = new Map<string, NoteRef[]>();
  for (const note of allNotes) {
    if (!note.reminderDates || note.reminderDates.length === 0) continue;
    const seen = new Set<string>();
    for (const iso of note.reminderDates) {
      const parsed = parseIsoDate(iso);
      if (!parsed) continue;
      const key = dayKey(parsed);
      if (seen.has(key)) continue;
      seen.add(key);
      const bucket = map.get(key);
      if (bucket) bucket.push(note);
      else map.set(key, [note]);
    }
  }
  for (const [, list] of map) {
    list.sort((a, b) => b.lastModified - a.lastModified);
  }
  return map;
}
