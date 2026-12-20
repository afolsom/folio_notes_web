import { dayToDate, parseIsoDate } from '../daily/dailyNotesEngine';
import {
  TableBacklinkFilter,
  TableColumn,
  TableDateRangeFilter,
  type NoteRef,
  type NoteTableRow,
  type TableFilterState,
  type TableSortState,
} from '../data/vaultModels';
import { matchesAllLabels } from '../markdown/noteLabelParser';
import { findWikiLinks, normalizeWikiTitle } from '../markdown/wikiLinkEngine';

export function countMarkdownWords(raw: string): number {
  const cleaned = raw.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter((tok) => /[A-Za-z0-9]/.test(tok)).length;
}

export function buildTableRows(
  notes: NoteRef[],
  noteBodiesById: Map<string, string>
): NoteTableRow[] {
  if (notes.length === 0) return [];

  const byNorm = new Map<string, NoteRef[]>();
  for (const n of notes) {
    const norm = normalizeWikiTitle(n.title);
    if (!norm) continue;
    const list = byNorm.get(norm);
    if (list) list.push(n);
    else byNorm.set(norm, [n]);
  }

  const incomingByTarget = new Map<string, string[]>();
  const outgoingBySource = new Map<string, string[]>();
  const wordCountById = new Map<string, number>();

  for (const src of notes) {
    const body = noteBodiesById.get(src.id) ?? src.previewSnippet;
    wordCountById.set(src.id, countMarkdownWords(body));
    const links = findWikiLinks(body);
    if (links.length === 0) {
      outgoingBySource.set(src.id, []);
      continue;
    }

    const seenOut = new Set<string>();
    const outTitles: string[] = [];
    for (const link of links) {
      const norm = normalizeWikiTitle(link.targetTitle);
      if (!norm || seenOut.has(norm)) continue;
      seenOut.add(norm);
      outTitles.push(link.targetTitle.trim());
      const targets = byNorm.get(norm) ?? [];
      for (const target of targets) {
        if (target.id === src.id) continue;
        const list = incomingByTarget.get(target.id);
        if (list) list.push(src.title);
        else incomingByTarget.set(target.id, [src.title]);
      }
    }
    outgoingBySource.set(src.id, outTitles);
  }

  return notes.map((note) => {
    const explicit = parseIsoDate(note.createdDate);
    const effectiveCreatedMillis = explicit
      ? dayToDate(explicit).getTime()
      : note.lastModified > 0
      ? note.lastModified
      : 0;
    const incoming = Array.from(new Set(incomingByTarget.get(note.id) ?? [])).sort((a, b) =>
      a.toLowerCase().localeCompare(b.toLowerCase())
    );
    const outgoing = outgoingBySource.get(note.id) ?? [];

    return {
      note,
      effectiveCreatedMillis,
      hasExplicitCreatedDate: explicit !== null,
      backlinksCount: incoming.length,
      outgoingLinksCount: outgoing.length,
      wordCount: wordCountById.get(note.id) ?? 0,
      backlinkSourceTitles: incoming,
      outgoingLinkTitles: outgoing,
    };
  });
}

function computeDateBounds(
  range: TableDateRangeFilter,
  nowMillis: number
): [number, number] | null {
  if (range === TableDateRangeFilter.ALL) return null;
  const end = new Date(nowMillis);
  end.setHours(23, 59, 59, 999);
  const daysBack =
    range === TableDateRangeFilter.TODAY ? 0 : range === TableDateRangeFilter.LAST_7_DAYS ? 6 : 29;
  const start = new Date(nowMillis);
  start.setDate(start.getDate() - daysBack);
  start.setHours(0, 0, 0, 0);
  return [start.getTime(), end.getTime()];
}

function compareByColumn(a: NoteTableRow, b: NoteTableRow, column: TableColumn): number {
  switch (column) {
    case TableColumn.TITLE:
      return a.note.title.toLowerCase().localeCompare(b.note.title.toLowerCase());
    case TableColumn.FOLDER:
      return a.note.folderDisplayName.toLowerCase().localeCompare(b.note.folderDisplayName.toLowerCase());
    case TableColumn.CREATED_DATE: {
      const c = a.effectiveCreatedMillis - b.effectiveCreatedMillis;
      return c !== 0 ? c : a.note.lastModified - b.note.lastModified;
    }
    case TableColumn.MODIFIED_DATE:
      return a.note.lastModified - b.note.lastModified;
    case TableColumn.LABELS:
      return a.note.labels
        .join(', ')
        .toLowerCase()
        .localeCompare(b.note.labels.join(', ').toLowerCase());
    case TableColumn.BACKLINKS:
      return a.backlinksCount - b.backlinksCount;
    case TableColumn.OUTGOING_LINKS:
      return a.outgoingLinksCount - b.outgoingLinksCount;
    case TableColumn.WORD_COUNT:
      return a.wordCount - b.wordCount;
    case TableColumn.SIZE:
      return a.note.sizeBytes - b.note.sizeBytes;
    case TableColumn.PREVIEW:
      return a.note.previewSnippet.toLowerCase().localeCompare(b.note.previewSnippet.toLowerCase());
  }
}

export function applyTableFiltersAndSort(
  rows: NoteTableRow[],
  filter: TableFilterState,
  sort: TableSortState,
  nowMillis = Date.now()
): NoteTableRow[] {
  if (rows.length === 0) return [];
  const tokens = filter.searchQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const bounds = computeDateBounds(filter.dateRangeFilter, nowMillis);

  const filtered = rows.filter((row) => {
    if (tokens.length > 0) {
      const haystack = [
        row.note.title,
        row.note.folderDisplayName,
        row.note.previewSnippet,
        row.note.labels.join(' '),
        row.backlinkSourceTitles.join(' '),
        row.outgoingLinkTitles.join(' '),
        row.note.createdDate ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!tokens.every((t) => haystack.includes(t))) return false;
    }
    if (filter.selectedFolders.size > 0) {
      const lower = row.note.folderDisplayName.toLowerCase();
      let found = false;
      for (const f of filter.selectedFolders) {
        if (f.toLowerCase() === lower) {
          found = true;
          break;
        }
      }
      if (!found) return false;
    }
    if (filter.selectedLabels.size > 0 && !matchesAllLabels(row.note.labels, filter.selectedLabels)) {
      return false;
    }
    if (filter.backlinkFilter === TableBacklinkFilter.HAS_BACKLINKS && row.backlinksCount <= 0) return false;
    if (filter.backlinkFilter === TableBacklinkFilter.NO_BACKLINKS && row.backlinksCount !== 0) return false;
    if (filter.backlinkFilter === TableBacklinkFilter.HAS_OUTGOING && row.outgoingLinksCount <= 0) return false;
    if (bounds) {
      if (row.effectiveCreatedMillis <= 0) return false;
      if (row.effectiveCreatedMillis < bounds[0] || row.effectiveCreatedMillis > bounds[1]) return false;
    }
    return true;
  });

  return filtered.sort((a, b) => {
    const primary = compareByColumn(a, b, sort.column);
    const directed = sort.ascending ? primary : -primary;
    if (directed !== 0) return directed;
    const tc = a.note.title.toLowerCase().localeCompare(b.note.title.toLowerCase());
    return tc !== 0 ? tc : a.note.id.localeCompare(b.note.id);
  });
}

export function extractAvailableTableFolders(rows: NoteTableRow[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of rows) {
    const name = r.note.folderDisplayName.trim();
    if (!name) continue;
    const lower = name.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    out.push(name);
  }
  return out.sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
}
