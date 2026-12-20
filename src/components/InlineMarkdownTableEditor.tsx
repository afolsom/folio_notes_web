import { memo, useEffect, useRef } from 'react';
import { AlignCenter, AlignLeft, AlignRight, Columns3, Minus, Plus, Rows3, Trash2 } from 'lucide-react';
import type {
  ActiveMarkdownTableCell,
  MarkdownTableData,
  TableColumnAlignment,
} from '../markdown/markdownTableEngine';

export const InlineMarkdownTableEditor = memo(function InlineMarkdownTableEditor({
  table,
  activeCell,
  onFocusCell,
  onChangeCell,
  onAddRow,
  onDeleteRow,
  onAddColumn,
  onDeleteColumn,
  onSetAlignment,
  onDeleteTable,
}: {
  table: MarkdownTableData;
  activeCell: ActiveMarkdownTableCell | null;
  onFocusCell: (cell: ActiveMarkdownTableCell) => void;
  onChangeCell: (rowIndex: number, colIndex: number, value: string) => void;
  onAddRow: (afterRowIndex: number) => void;
  onDeleteRow: (rowIndex: number) => void;
  onAddColumn: (afterColIndex: number) => void;
  onDeleteColumn: (colIndex: number) => void;
  onSetAlignment: (colIndex: number, align: TableColumnAlignment) => void;
  onDeleteTable: () => void;
}) {
  const cellRefs = useRef<Map<string, HTMLInputElement>>(new Map());
  const isFocused = activeCell?.tableStartOffset === table.startOffset;
  const activeRow = isFocused ? activeCell.rowIndex : table.rows.length;
  const activeCol = isFocused ? activeCell.colIndex : table.headers.length - 1;
  const currentAlign = table.alignments[activeCol] ?? 'LEFT';

  useEffect(() => {
    if (!isFocused || !activeCell) return;
    const key = `${activeCell.rowIndex}-${activeCell.colIndex}`;
    const el = cellRefs.current.get(key);
    if (el && document.activeElement !== el) {
      el.focus();
    }
  }, [isFocused, activeCell?.rowIndex, activeCell?.colIndex, activeCell?.tableStartOffset]); // eslint-disable-line react-hooks/exhaustive-deps

  const alignClass = (align: TableColumnAlignment) =>
    align === 'CENTER' ? 'text-center' : align === 'RIGHT' ? 'text-right' : 'text-left';

  return (
    <div className="my-3 rounded-2xl border border-[var(--folio-outline)] bg-[var(--folio-surface-lowest)] overflow-hidden shadow-xs">
      <div className="flex items-stretch overflow-x-auto folio-scroll">
        <table className="flex-1 min-w-full border-collapse">
          <thead>
            <tr className="bg-[var(--folio-surface-container)]/90">
              {table.headers.map((cell, cIdx) => {
                const selected = isFocused && activeCell.rowIndex === 0 && activeCell.colIndex === cIdx;
                return (
                  <th
                    key={`h-${cIdx}`}
                    className={`border-b border-r border-[var(--folio-outline)] last:border-r-0 p-0 min-w-[120px] ${
                      selected ? 'ring-2 ring-inset ring-[var(--folio-primary)]' : ''
                    }`}
                  >
                    <input
                      ref={(el) => {
                        const k = `0-${cIdx}`;
                        if (el) cellRefs.current.set(k, el);
                        else cellRefs.current.delete(k);
                      }}
                      type="text"
                      value={cell}
                      onFocus={() => onFocusCell({ tableStartOffset: table.startOffset, rowIndex: 0, colIndex: cIdx })}
                      onChange={(e) => onChangeCell(0, cIdx, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          onAddRow(0);
                        }
                      }}
                      placeholder={`Header ${cIdx + 1}`}
                      className={`w-full px-3 py-2 bg-transparent text-xs font-semibold text-[var(--folio-ink)] placeholder:text-[var(--folio-ink-subtle)] focus:outline-none ${alignClass(
                        table.alignments[cIdx] ?? 'LEFT'
                      )}`}
                    />
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rOffset) => {
              const rowIndex = rOffset + 1;
              return (
                <tr key={`r-${rOffset}`} className="border-b border-[var(--folio-outline-variant)] last:border-b-0">
                  {row.map((cell, cIdx) => {
                    const selected = isFocused && activeCell.rowIndex === rowIndex && activeCell.colIndex === cIdx;
                    return (
                      <td
                        key={`c-${rOffset}-${cIdx}`}
                        className={`border-r border-[var(--folio-outline-variant)] last:border-r-0 p-0 min-w-[120px] ${
                          selected ? 'ring-2 ring-inset ring-[var(--folio-primary)] bg-[var(--folio-primary-container)]/15' : ''
                        }`}
                      >
                        <input
                          ref={(el) => {
                            const k = `${rowIndex}-${cIdx}`;
                            if (el) cellRefs.current.set(k, el);
                            else cellRefs.current.delete(k);
                          }}
                          type="text"
                          value={cell}
                          onFocus={() =>
                            onFocusCell({ tableStartOffset: table.startOffset, rowIndex, colIndex: cIdx })
                          }
                          onChange={(e) => onChangeCell(rowIndex, cIdx, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              onAddRow(rowIndex);
                            }
                          }}
                          placeholder="—"
                          className={`w-full px-3 py-2 bg-transparent text-sm text-[var(--folio-ink)] placeholder:text-[var(--folio-ink-subtle)]/50 focus:outline-none ${alignClass(
                            table.alignments[cIdx] ?? 'LEFT'
                          )}`}
                        />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Right rail + Col button */}
        <button
          type="button"
          onClick={() => onAddColumn(table.headers.length - 1)}
          className="px-2 bg-[var(--folio-surface-container)]/50 hover:bg-[var(--folio-primary-container)]/50 border-l border-[var(--folio-outline)] text-[var(--folio-ink-muted)] hover:text-[var(--folio-primary)] flex flex-col items-center justify-center gap-0.5 transition-colors shrink-0"
          title="Add column"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="text-[9px] font-semibold">Col</span>
        </button>
      </div>

      {/* Bottom controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-[var(--folio-surface-container)]/55 border-t border-[var(--folio-outline-variant)]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onAddRow(activeRow)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-high)] hover:text-[var(--folio-ink)]"
          >
            <Rows3 className="w-3 h-3" /> + Row
          </button>
          <button
            type="button"
            disabled={activeRow <= 0 || table.rows.length <= 1}
            onClick={() => onDeleteRow(activeRow)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-high)] disabled:opacity-35"
          >
            <Minus className="w-3 h-3" /> Row
          </button>
          <button
            type="button"
            disabled={table.headers.length <= 1}
            onClick={() => onDeleteColumn(activeCol)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-high)] disabled:opacity-35"
          >
            <Columns3 className="w-3 h-3" /> − Col
          </button>
        </div>

        <div className="flex items-center gap-1">
          {(
            [
              { id: 'LEFT', icon: AlignLeft },
              { id: 'CENTER', icon: AlignCenter },
              { id: 'RIGHT', icon: AlignRight },
            ] as const
          ).map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onSetAlignment(activeCol, id)}
              className={`p-1 rounded-lg transition-colors ${
                currentAlign === id
                  ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)]'
                  : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-high)]'
              }`}
              title={`Align ${id.toLowerCase()}`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}
          <button
            type="button"
            onClick={onDeleteTable}
            className="p-1 ml-1 rounded-lg text-[var(--folio-ink-muted)] hover:text-[var(--folio-error)] hover:bg-[var(--folio-error-container)]/40"
            title="Delete table"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
});
