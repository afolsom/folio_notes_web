export type VaultSource =
  | {
      kind: 'local';
      displayName: string;
    }
  | {
      kind: 'directory';
      id: string;
      displayName: string;
      providerLabel: string;
    };

export interface RecentExternalVault {
  id: string;
  displayName: string;
  providerLabel: string;
  lastUsedMillis: number;
}

export interface BreadcrumbItem {
  folderId: string;
  name: string;
}

export interface ResolvedDailyFolder {
  folderId: string;
  displayName: string;
  wasCreated: boolean;
}

export interface ResolvedTemplateFolder {
  folderId: string;
  displayName: string;
  wasCreated: boolean;
  seededStarterNote: boolean;
  autoTaggedCount: number;
}

export interface FolderRef {
  id: string;
  name: string;
  parentId: string;
  relativePath: string;
  itemCount: number | null;
  lastModified: number;
}

export interface NoteRef {
  id: string;
  title: string;
  fileName: string;
  parentFolderId: string;
  folderDisplayName: string;
  previewSnippet: string;
  lastModified: number;
  sizeBytes: number;
  labels: string[];
  createdDate: string | null;
  reminderDates: string[];
}

export interface FolderContents {
  currentFolder: BreadcrumbItem;
  breadcrumbs: BreadcrumbItem[];
  folders: FolderRef[];
  notes: NoteRef[];
}

export interface MoveFolderTarget {
  folderId: string;
  displayName: string;
  depth: number;
}

export interface BacklinkMention {
  sourceNote: NoteRef;
  contextSnippets: string[];
  mentionCount: number;
}

export interface OutgoingLinkItem {
  targetTitle: StringOrNever;
  displayLabel: string;
  resolvedNote: NoteRef | null;
}

type StringOrNever = string;

export enum NotesBrowserLayout {
  CARDS = 'CARDS',
  LIST = 'LIST',
}

export enum TableColumn {
  TITLE = 'TITLE',
  FOLDER = 'FOLDER',
  CREATED_DATE = 'CREATED_DATE',
  LABELS = 'LABELS',
  BACKLINKS = 'BACKLINKS',
  MODIFIED_DATE = 'MODIFIED_DATE',
  OUTGOING_LINKS = 'OUTGOING_LINKS',
  WORD_COUNT = 'WORD_COUNT',
  SIZE = 'SIZE',
  PREVIEW = 'PREVIEW',
}

export const TABLE_COLUMN_META: Record<
  TableColumn,
  { label: string; defaultVisible: boolean; widthPx: number }
> = {
  [TableColumn.TITLE]: { label: 'Title', defaultVisible: true, widthPx: 210 },
  [TableColumn.FOLDER]: { label: 'Folder', defaultVisible: true, widthPx: 140 },
  [TableColumn.CREATED_DATE]: { label: 'Created', defaultVisible: true, widthPx: 124 },
  [TableColumn.LABELS]: { label: 'Labels', defaultVisible: true, widthPx: 184 },
  [TableColumn.BACKLINKS]: { label: 'Backlinks', defaultVisible: true, widthPx: 108 },
  [TableColumn.MODIFIED_DATE]: { label: 'Modified', defaultVisible: false, widthPx: 124 },
  [TableColumn.OUTGOING_LINKS]: { label: 'Links Out', defaultVisible: false, widthPx: 108 },
  [TableColumn.WORD_COUNT]: { label: 'Words', defaultVisible: false, widthPx: 90 },
  [TableColumn.SIZE]: { label: 'Size', defaultVisible: false, widthPx: 88 },
  [TableColumn.PREVIEW]: { label: 'Preview', defaultVisible: false, widthPx: 248 },
};

export const ALL_TABLE_COLUMNS: TableColumn[] = [
  TableColumn.TITLE,
  TableColumn.FOLDER,
  TableColumn.CREATED_DATE,
  TableColumn.LABELS,
  TableColumn.BACKLINKS,
  TableColumn.MODIFIED_DATE,
  TableColumn.OUTGOING_LINKS,
  TableColumn.WORD_COUNT,
  TableColumn.SIZE,
  TableColumn.PREVIEW,
];

export const DEFAULT_VISIBLE_TABLE_COLUMNS: TableColumn[] = ALL_TABLE_COLUMNS.filter(
  (col) => TABLE_COLUMN_META[col].defaultVisible
);

export interface NoteTableRow {
  note: NoteRef;
  effectiveCreatedMillis: number;
  hasExplicitCreatedDate: boolean;
  backlinksCount: number;
  outgoingLinksCount: number;
  wordCount: number;
  backlinkSourceTitles: string[];
  outgoingLinkTitles: string[];
}

export enum TableBacklinkFilter {
  ALL = 'ALL',
  HAS_BACKLINKS = 'HAS_BACKLINKS',
  NO_BACKLINKS = 'NO_BACKLINKS',
  HAS_OUTGOING = 'HAS_OUTGOING',
}

export enum TableDateRangeFilter {
  ALL = 'ALL',
  TODAY = 'TODAY',
  LAST_7_DAYS = 'LAST_7_DAYS',
  LAST_30_DAYS = 'LAST_30_DAYS',
}

export interface TableFilterState {
  searchQuery: string;
  selectedFolders: Set<string>;
  selectedLabels: Set<string>;
  backlinkFilter: TableBacklinkFilter;
  dateRangeFilter: TableDateRangeFilter;
}

export function createEmptyTableFilter(): TableFilterState {
  return {
    searchQuery: '',
    selectedFolders: new Set(),
    selectedLabels: new Set(),
    backlinkFilter: TableBacklinkFilter.ALL,
    dateRangeFilter: TableDateRangeFilter.ALL,
  };
}

export function hasActiveTableFilters(filter: TableFilterState): boolean {
  return (
    filter.searchQuery.trim().length > 0 ||
    filter.selectedFolders.size > 0 ||
    filter.selectedLabels.size > 0 ||
    filter.backlinkFilter !== TableBacklinkFilter.ALL ||
    filter.dateRangeFilter !== TableDateRangeFilter.ALL
  );
}

export interface TableSortState {
  column: TableColumn;
  ascending: boolean;
}

export enum FolioTab {
  NOTES = 'NOTES',
  TABLE = 'TABLE',
  CALENDAR = 'CALENDAR',
  MINDMAP = 'MINDMAP',
}

export interface TextSelection {
  start: number;
  end: number;
}

export interface ActiveTableCell {
  segmentIndex: number;
  rowIndex: number;
  colIndex: number;
  selectionStart: number;
  selectionEnd: number;
}
