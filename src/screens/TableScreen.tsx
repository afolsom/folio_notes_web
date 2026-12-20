import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Columns3,
  MoreVertical,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Table2,
  X,
} from 'lucide-react';
import {
  ALL_TABLE_COLUMNS,
  TABLE_COLUMN_META,
  TableBacklinkFilter,
  TableColumn,
  TableDateRangeFilter,
  createEmptyTableFilter,
  hasActiveTableFilters,
  type NoteRef,
  type NoteTableRow,
} from '../data/vaultModels';
import { formatBytes, formatShortDate } from '../data/vaultRepository';
import type { FolioStore } from '../hooks/useFolioStore';
import { NoteLabelPill } from '../components/LabelComponents';
import { ModalShell } from '../components/ModalShell';
import { PWAInstallButton } from '../components/PWAInstallButton';

const BACKLINK_FILTER_LABELS: Record<TableBacklinkFilter, string> = {
  [TableBacklinkFilter.ALL]: 'Any',
  [TableBacklinkFilter.HAS_BACKLINKS]: 'Has backlinks',
  [TableBacklinkFilter.NO_BACKLINKS]: 'No backlinks',
  [TableBacklinkFilter.HAS_OUTGOING]: 'Has outgoing',
};

const DATE_RANGE_LABELS: Record<TableDateRangeFilter, string> = {
  [TableDateRangeFilter.ALL]: 'All time',
  [TableDateRangeFilter.TODAY]: 'Today',
  [TableDateRangeFilter.LAST_7_DAYS]: 'Last 7 days',
  [TableDateRangeFilter.LAST_30_DAYS]: 'Last 30 days',
};

export function TableScreen({
  store,
  onOpenNoteActions,
}: {
  store: FolioStore;
  onOpenNoteActions: (note: NoteRef) => void;
}) {
  const [showColumnsModal, setShowColumnsModal] = useState(false);
  const [showFiltersModal, setShowFiltersModal] = useState(false);
  const filter = store.tableFilter;
  const filtersActive = hasActiveTableFilters(filter);
  const visibleCols = store.visibleTableColumns.length > 0 ? store.visibleTableColumns : [TableColumn.TITLE];

  const renderCell = (row: NoteTableRow, col: TableColumn) => {
    switch (col) {
      case TableColumn.TITLE:
        return (
          <span className="font-medium text-[var(--folio-ink)] truncate block">
            {row.note.title}
          </span>
        );
      case TableColumn.FOLDER:
        return <span className="text-[var(--folio-ink-muted)] truncate block">{row.note.folderDisplayName}</span>;
      case TableColumn.CREATED_DATE:
        return (
          <span className="font-mono-code tabular-nums text-[var(--folio-ink-muted)]">
            {row.note.createdDate ?? formatShortDate(row.effectiveCreatedMillis)}
          </span>
        );
      case TableColumn.MODIFIED_DATE:
        return (
          <span className="font-mono-code tabular-nums text-[var(--folio-ink-muted)]">
            {formatShortDate(row.note.lastModified)}
          </span>
        );
      case TableColumn.LABELS:
        return (
          <div className="flex items-center gap-1 overflow-hidden">
            {row.note.labels.slice(0, 2).map((l) => (
              <NoteLabelPill key={l} label={l} compact />
            ))}
            {row.note.labels.length > 2 && (
              <span className="text-[10px] text-[var(--folio-ink-subtle)] tabular-nums shrink-0">
                +{row.note.labels.length - 2}
              </span>
            )}
          </div>
        );
      case TableColumn.BACKLINKS:
        return (
          <span className="font-mono-code tabular-nums text-[var(--folio-link-ink)] font-semibold">
            {row.backlinksCount}
          </span>
        );
      case TableColumn.OUTGOING_LINKS:
        return (
          <span className="font-mono-code tabular-nums text-[var(--folio-ink-muted)]">
            {row.outgoingLinksCount}
          </span>
        );
      case TableColumn.WORD_COUNT:
        return (
          <span className="font-mono-code tabular-nums text-[var(--folio-ink-muted)]">
            {row.wordCount}
          </span>
        );
      case TableColumn.SIZE:
        return (
          <span className="font-mono-code tabular-nums text-[var(--folio-ink-muted)]">
            {formatBytes(row.note.sizeBytes)}
          </span>
        );
      case TableColumn.PREVIEW:
        return (
          <span className="text-[var(--folio-ink-muted)] truncate block">
            {row.note.previewSnippet || '—'}
          </span>
        );
    }
  };

  return (
    <div className="flex flex-col h-full bg-[var(--folio-paper)] text-[var(--folio-ink)]">
      {/* Header */}
      <header className="shrink-0 px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-2 border-b border-[var(--folio-outline-variant)]/70">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="font-editorial text-[24px] leading-none font-semibold tracking-tight">
            All Notes
          </h1>
          <span className="font-mono-code tabular-nums text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)]">
            {store.filteredTableRows.length}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => setShowColumnsModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[var(--folio-surface-container)] border border-[var(--folio-outline)] text-xs font-medium text-[var(--folio-ink)] hover:border-[var(--folio-primary)] transition-colors"
          >
            <Columns3 className="w-3.5 h-3.5 text-[var(--folio-primary)]" />
            <span className="tabular-nums">Columns ({visibleCols.length})</span>
          </button>
          <button
            type="button"
            onClick={() => void store.refreshAll()}
            className="p-2 rounded-full text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)]"
            aria-label="Refresh table"
          >
            <RefreshCw className={`w-4 h-4 ${store.isLoadingTable ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      {/* Search & Filter Strip */}
      <div className="shrink-0 px-4 py-2.5 space-y-2 border-b border-[var(--folio-outline-variant)]/60">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--folio-ink-subtle)]" />
            <input
              type="text"
              value={filter.searchQuery}
              onChange={(e) => store.setTableFilter({ ...filter, searchQuery: e.target.value })}
              placeholder="Filter table rows…"
              className="w-full pl-9 pr-8 py-1.5 rounded-full bg-[var(--folio-surface-container)] border border-[var(--folio-outline-variant)] text-sm text-[var(--folio-ink)] placeholder:text-[var(--folio-ink-subtle)] focus:outline-none focus:border-[var(--folio-primary)]"
            />
            {filter.searchQuery && (
              <button
                type="button"
                onClick={() => store.setTableFilter({ ...filter, searchQuery: '' })}
                className="p-1 rounded-full absolute right-2 top-1/2 -translate-y-1/2 text-[var(--folio-ink-subtle)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowFiltersModal(true)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors shrink-0 ${
              filtersActive
                ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)] border-[var(--folio-primary)]'
                : 'bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)] border-[var(--folio-outline)] hover:border-[var(--folio-primary)]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filter
          </button>
          {filtersActive && (
            <button
              type="button"
              onClick={() => store.setTableFilter(createEmptyTableFilter())}
              className="text-xs font-semibold text-[var(--folio-secondary)] hover:underline shrink-0"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Table Body */}
      <div className="flex-1 overflow-auto folio-scroll">
        {store.filteredTableRows.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-2">
            <Table2 className="w-8 h-8 mx-auto text-[var(--folio-ink-subtle)]" />
            <p className="text-sm font-medium text-[var(--folio-ink)]">
              {store.tableRows.length === 0 ? 'No notes in this vault yet' : 'No notes match your filters'}
            </p>
            {filtersActive && (
              <button
                type="button"
                onClick={() => store.setTableFilter(createEmptyTableFilter())}
                className="text-xs font-semibold text-[var(--folio-primary)] hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <table className="min-w-full border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-[var(--folio-surface-container)] border-b border-[var(--folio-outline)]">
              <tr>
                {visibleCols.map((col) => {
                  const meta = TABLE_COLUMN_META[col];
                  const isSorted = store.tableSort.column === col;
                  return (
                    <th
                      key={col}
                      style={{ minWidth: `${meta.widthPx}px` }}
                      className="text-left px-3 py-2.5 font-semibold text-[var(--folio-ink-muted)] uppercase tracking-wider text-[10.5px] select-none"
                    >
                      <button
                        type="button"
                        onClick={() => store.toggleTableSort(col)}
                        className="inline-flex items-center gap-1 hover:text-[var(--folio-ink)] transition-colors"
                      >
                        <span>{meta.label}</span>
                        {isSorted &&
                          (store.tableSort.ascending ? (
                            <ArrowUp className="w-3 h-3 text-[var(--folio-primary)]" />
                          ) : (
                            <ArrowDown className="w-3 h-3 text-[var(--folio-primary)]" />
                          ))}
                      </button>
                    </th>
                  );
                })}
                <th className="w-10 px-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--folio-outline-variant)] bg-[var(--folio-surface-lowest)]">
              {store.filteredTableRows.map((row) => {
                const isActive = store.activeNote?.id === row.note.id;
                return (
                  <tr
                    key={row.note.id}
                    onClick={() => void store.openNote(row.note)}
                    className={`cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[var(--folio-primary-container)]/40'
                        : 'hover:bg-[var(--folio-surface-container)]/55'
                    }`}
                  >
                    {visibleCols.map((col) => (
                      <td key={col} className="px-3 py-2.5 max-w-[260px]">
                        {renderCell(row, col)}
                      </td>
                    ))}
                    <td className="px-2 py-2 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenNoteActions(row.note);
                        }}
                        className="p-1 rounded-full text-[var(--folio-ink-subtle)] hover:bg-[var(--folio-surface-high)] hover:text-[var(--folio-ink)]"
                        aria-label={`Actions for ${row.note.title}`}
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Columns Modal */}
      <ModalShell
        open={showColumnsModal}
        onClose={() => setShowColumnsModal(false)}
        title="Visible Columns"
        maxWidthClass="max-w-sm"
        footer={
          <button
            type="button"
            onClick={() => setShowColumnsModal(false)}
            className="px-4 py-2 rounded-full bg-[var(--folio-primary)] text-[var(--folio-on-primary)] text-sm font-semibold"
          >
            Done
          </button>
        }
      >
        <div className="divide-y divide-[var(--folio-outline-variant)] rounded-2xl border border-[var(--folio-outline)] overflow-hidden">
          {ALL_TABLE_COLUMNS.map((col) => {
            const checked = visibleCols.includes(col);
            const isLocked = col === TableColumn.TITLE;
            return (
              <button
                key={col}
                type="button"
                disabled={isLocked}
                onClick={() => {
                  const next = checked
                    ? visibleCols.filter((c) => c !== col)
                    : ALL_TABLE_COLUMNS.filter((c) => c === col || visibleCols.includes(c));
                  store.setVisibleTableColumns(next);
                }}
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-sm text-[var(--folio-ink)] hover:bg-[var(--folio-surface-container)] disabled:opacity-65"
              >
                <span>{TABLE_COLUMN_META[col].label}</span>
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                    checked
                      ? 'bg-[var(--folio-primary)] border-[var(--folio-primary)] text-[var(--folio-on-primary)]'
                      : 'border-[var(--folio-outline)]'
                  }`}
                >
                  {checked && <Check className="w-3.5 h-3.5" />}
                </span>
              </button>
            );
          })}
        </div>
      </ModalShell>

      {/* Filters Modal */}
      <ModalShell
        open={showFiltersModal}
        onClose={() => setShowFiltersModal(false)}
        title="Filter Table"
        footer={
          <>
            <button
              type="button"
              onClick={() => store.setTableFilter(createEmptyTableFilter())}
              className="mr-auto text-xs font-semibold text-[var(--folio-secondary)] hover:underline"
            >
              Reset all
            </button>
            <button
              type="button"
              onClick={() => setShowFiltersModal(false)}
              className="px-4 py-2 rounded-full bg-[var(--folio-primary)] text-[var(--folio-on-primary)] text-sm font-semibold"
            >
              Apply
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--folio-ink-subtle)]">
              Links
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(BACKLINK_FILTER_LABELS) as TableBacklinkFilter[]).map((key) => {
                const active = filter.backlinkFilter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => store.setTableFilter({ ...filter, backlinkFilter: key })}
                    className={`px-3 py-1 rounded-full text-xs font-medium border ${
                      active
                        ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)] border-[var(--folio-primary)]'
                        : 'bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)] border-[var(--folio-outline)]'
                    }`}
                  >
                    {BACKLINK_FILTER_LABELS[key]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--folio-ink-subtle)]">
              Created Date
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(DATE_RANGE_LABELS) as TableDateRangeFilter[]).map((key) => {
                const active = filter.dateRangeFilter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => store.setTableFilter({ ...filter, dateRangeFilter: key })}
                    className={`px-3 py-1 rounded-full text-xs font-medium border ${
                      active
                        ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)] border-[var(--folio-primary)]'
                        : 'bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)] border-[var(--folio-outline)]'
                    }`}
                  >
                    {DATE_RANGE_LABELS[key]}
                  </button>
                );
              })}
            </div>
          </div>

          {store.availableTableFolders.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--folio-ink-subtle)]">
                Folders
              </div>
              <div className="flex flex-wrap gap-1.5">
                {store.availableTableFolders.map((folderName) => {
                  const selected = filter.selectedFolders.has(folderName);
                  return (
                    <button
                      key={folderName}
                      type="button"
                      onClick={() => {
                        const next = new Set(filter.selectedFolders);
                        if (selected) next.delete(folderName);
                        else next.add(folderName);
                        store.setTableFilter({ ...filter, selectedFolders: next });
                      }}
                      className={`px-3 py-1 rounded-full text-xs font-medium border ${
                        selected
                          ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)] border-[var(--folio-primary)]'
                          : 'bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)] border-[var(--folio-outline)]'
                      }`}
                    >
                      {folderName}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {store.availableLabels.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--folio-ink-subtle)]">
                Labels
              </div>
              <div className="flex flex-wrap gap-1.5">
                {store.availableLabels.map((label) => {
                  const selected = filter.selectedLabels.has(label);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        const next = new Set(filter.selectedLabels);
                        if (selected) next.delete(label);
                        else next.add(label);
                        store.setTableFilter({ ...filter, selectedLabels: next });
                      }}
                      className={`px-3 py-1 rounded-full text-xs font-medium border ${
                        selected
                          ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)] border-[var(--folio-primary)]'
                          : 'bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)] border-[var(--folio-outline)]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </ModalShell>
    </div>
  );
}
