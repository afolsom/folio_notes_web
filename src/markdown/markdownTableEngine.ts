export type TableColumnAlignment = 'LEFT' | 'CENTER' | 'RIGHT';

export interface MarkdownTableData {
  startOffset: number;
  endOffset: number;
  headers: string[];
  alignments: TableColumnAlignment[];
  rows: string[][];
}

export interface ActiveMarkdownTableCell {
  tableStartOffset: number;
  rowIndex: number; // 0 = header, >=1 = body
  colIndex: number;
}

export type DocumentSegment =
  | {
      kind: 'prose';
      segmentIndex: number;
      startOffset: number;
      endOffset: number;
      text: string;
      needsLeadingNewlineOnInsert: boolean;
    }
  | {
      kind: 'table';
      tableIndex: number;
      table: MarkdownTableData;
    };

export interface TableMutationResult {
  text: string;
  cursor: number;
  focusCell: ActiveMarkdownTableCell | null;
}

const SEPARATOR_CELL_REGEX = /^:?-{1,}:?$/;

interface LineSpan {
  startOffset: number;
  endOffset: number;
  text: string;
}

function splitLinesWithOffsets(text: string): LineSpan[] {
  const result: LineSpan[] = [];
  let lineStart = 0;
  while (lineStart <= text.length) {
    const nl = text.indexOf('\n', lineStart);
    const lineEnd = nl === -1 ? text.length : nl;
    result.push({ startOffset: lineStart, endOffset: lineEnd, text: text.slice(lineStart, lineEnd) });
    if (nl === -1) break;
    lineStart = nl + 1;
  }
  return result;
}

function stripSinglePadding(raw: string): string {
  let out = raw;
  if (out.startsWith(' ')) out = out.slice(1);
  if (out.endsWith(' ')) out = out.slice(0, -1);
  return out;
}

function splitPipeCells(line: string, trimStrictly = false): string[] {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return [];
  const rawParts: string[] = [];
  let current = '';
  let idx = 0;
  while (idx < trimmed.length) {
    const ch = trimmed[idx];
    if (ch === '\\' && idx + 1 < trimmed.length && trimmed[idx + 1] === '|') {
      current += '|';
      idx += 2;
    } else if (ch === '|') {
      rawParts.push(current);
      current = '';
      idx++;
    } else {
      current += ch;
      idx++;
    }
  }
  rawParts.push(current);
  if (trimmed.startsWith('|') && rawParts.length > 0 && rawParts[0] === '') rawParts.shift();
  if (trimmed.endsWith('|') && rawParts.length > 0 && rawParts[rawParts.length - 1] === '') rawParts.pop();
  return rawParts.map((p) => (trimStrictly ? p.trim() : stripSinglePadding(p)));
}

function parseHeaderOrRow(line: string): string[] | null {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return null;
  if (trimmed.startsWith('```') || trimmed.startsWith('>') || trimmed.startsWith('#')) return null;
  const cells = splitPipeCells(line);
  return cells.length > 0 ? cells : null;
}

function parseSeparatorLine(line: string): TableColumnAlignment[] | null {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return null;
  const rawCells = splitPipeCells(line, true);
  if (rawCells.length === 0) return null;
  const aligns: TableColumnAlignment[] = [];
  for (const cell of rawCells) {
    if (!SEPARATOR_CELL_REGEX.test(cell)) return null;
    const sc = cell.startsWith(':');
    const ec = cell.endsWith(':');
    if (sc && ec) aligns.push('CENTER');
    else if (ec) aligns.push('RIGHT');
    else aligns.push('LEFT');
  }
  return aligns;
}

function normalizeRow(cells: string[], colCount: number): string[] {
  return Array.from({ length: colCount }, (_, i) => cells[i] ?? '');
}

function sanitizeCell(raw: string): string {
  return raw.replace(/\r\n/g, ' ').replace(/[\n\r]/g, ' ');
}

function escapeCell(raw: string): string {
  return sanitizeCell(raw).replace(/\|/g, '\\|');
}

export function getTableCell(table: MarkdownTableData, rowIndex: number, colIndex: number): string {
  if (rowIndex === 0) return table.headers[colIndex] ?? '';
  return table.rows[rowIndex - 1]?.[colIndex] ?? '';
}

export function serializeTable(table: MarkdownTableData): string {
  const colCount = Math.max(1, table.headers.length);
  const formatRow = (cells: string[]) =>
    '|' +
    Array.from({ length: colCount }, (_, c) => ` ${escapeCell(cells[c] ?? '')} `).join('|') +
    '|';
  const sepRow =
    '|' +
    Array.from({ length: colCount }, (_, c) => {
      const a = table.alignments[c] ?? 'LEFT';
      const marker = a === 'CENTER' ? ':---:' : a === 'RIGHT' ? '---:' : ':---';
      return ` ${marker} `;
    }).join('|') +
    '|';
  return [formatRow(table.headers), sepRow, ...table.rows.map(formatRow)].join('\n');
}

export function findMarkdownTables(text: string): MarkdownTableData[] {
  if (!text || !text.includes('|')) return [];
  const lines = splitLinesWithOffsets(text);
  if (lines.length < 2) return [];

  const tables: MarkdownTableData[] = [];
  let idx = 0;
  let inCode = false;
  let inMath = false;

  while (idx < lines.length) {
    const line = lines[idx];
    const trimmed = line.text.trimStart();
    if (trimmed.startsWith('```')) {
      inCode = !inCode;
      idx++;
      continue;
    }
    if (!inCode && trimmed.trim() === '$$') {
      inMath = !inMath;
      idx++;
      continue;
    }
    if (inCode || inMath) {
      idx++;
      continue;
    }

    if (idx + 1 < lines.length) {
      const headerCells = parseHeaderOrRow(line.text);
      const alignments = parseSeparatorLine(lines[idx + 1].text);
      if (headerCells && alignments && headerCells.length === alignments.length) {
        const colCount = alignments.length;
        const bodyRows: string[][] = [];
        let endIdx = idx + 1;
        let rc = idx + 2;
        while (rc < lines.length) {
          const cand = lines[rc];
          const ct = cand.text.trim();
          if (!ct || ct.startsWith('```') || ct === '$$' || ct.startsWith('#') || !cand.text.includes('|')) {
            break;
          }
          bodyRows.push(normalizeRow(splitPipeCells(cand.text), colCount));
          endIdx = rc;
          rc++;
        }
        tables.push({
          startOffset: line.startOffset,
          endOffset: lines[endIdx].endOffset,
          headers: normalizeRow(headerCells, colCount),
          alignments,
          rows: bodyRows,
        });
        idx = endIdx + 1;
        continue;
      }
    }
    idx++;
  }
  return tables;
}

export function parseDocumentSegments(text: string): DocumentSegment[] {
  const tables = findMarkdownTables(text);
  if (tables.length === 0) {
    return [
      {
        kind: 'prose',
        segmentIndex: 0,
        startOffset: 0,
        endOffset: text.length,
        text,
        needsLeadingNewlineOnInsert: false,
      },
    ];
  }

  const segments: DocumentSegment[] = [];
  let cursor = 0;
  let proseIdx = 0;

  tables.forEach((table, tableIndex) => {
    const proseEnd =
      table.startOffset > cursor && text[table.startOffset - 1] === '\n'
        ? table.startOffset - 1
        : table.startOffset;
    if (proseEnd > cursor) {
      segments.push({
        kind: 'prose',
        segmentIndex: proseIdx++,
        startOffset: cursor,
        endOffset: proseEnd,
        text: text.slice(cursor, proseEnd),
        needsLeadingNewlineOnInsert: false,
      });
    } else if (tableIndex === 0 && table.startOffset === 1 && text[0] === '\n') {
      segments.push({
        kind: 'prose',
        segmentIndex: proseIdx++,
        startOffset: 0,
        endOffset: 0,
        text: '',
        needsLeadingNewlineOnInsert: false,
      });
    }
    segments.push({ kind: 'table', tableIndex, table });
    cursor = table.endOffset < text.length && text[table.endOffset] === '\n' ? table.endOffset + 1 : table.endOffset;
  });

  const lastEnd = tables[tables.length - 1].endOffset;
  const trailingNeedsNl = lastEnd === text.length && text.length > 0 && !text.endsWith('\n');
  segments.push({
    kind: 'prose',
    segmentIndex: proseIdx,
    startOffset: Math.min(cursor, text.length),
    endOffset: text.length,
    text: text.slice(Math.min(cursor, text.length)),
    needsLeadingNewlineOnInsert: trailingNeedsNl,
  });

  return segments;
}

export function findTableByStart(text: string, tableStartOffset: number): MarkdownTableData | null {
  return findMarkdownTables(text).find((t) => t.startOffset === tableStartOffset) ?? null;
}

function replaceTable(
  text: string,
  original: MarkdownTableData,
  updated: MarkdownTableData,
  focusCell: ActiveMarkdownTableCell | null
): TableMutationResult {
  const serialized = serializeTable(updated);
  const nextText = text.slice(0, original.startOffset) + serialized + text.slice(original.endOffset);
  return {
    text: nextText,
    cursor: original.startOffset + serialized.length,
    focusCell,
  };
}

export function insertStarterTable(
  text: string,
  selStart: number,
  selEnd: number,
  columns = 2,
  bodyRows = 1
): TableMutationResult {
  const safeCols = Math.max(1, columns);
  const safeRows = Math.max(1, bodyRows);
  const starter: MarkdownTableData = {
    startOffset: 0,
    endOffset: 0,
    headers: Array.from({ length: safeCols }, () => ''),
    alignments: Array.from({ length: safeCols }, () => 'LEFT'),
    rows: Array.from({ length: safeRows }, () => Array.from({ length: safeCols }, () => '')),
  };
  const md = serializeTable(starter);
  const s = Math.max(0, Math.min(Math.min(selStart, selEnd), text.length));
  const e = Math.max(s, Math.min(Math.max(selStart, selEnd), text.length));
  const prefix = s === 0 || text.slice(0, s).endsWith('\n\n') ? '' : text[s - 1] === '\n' ? '\n' : '\n\n';
  const suffix = e >= text.length ? '\n' : text.slice(e).startsWith('\n\n') ? '' : text[e] === '\n' ? '\n' : '\n\n';
  const tableStartOffset = s + prefix.length;
  const nextText = text.slice(0, s) + prefix + md + suffix + text.slice(e);
  return {
    text: nextText,
    cursor: tableStartOffset + md.length,
    focusCell: { tableStartOffset, rowIndex: 0, colIndex: 0 },
  };
}

export function updateTableCell(
  text: string,
  tableStartOffset: number,
  rowIndex: number,
  colIndex: number,
  newCellText: string
): TableMutationResult {
  const table = findTableByStart(text, tableStartOffset);
  if (!table || colIndex < 0 || colIndex >= table.headers.length) {
    return { text, cursor: text.length, focusCell: null };
  }
  const clean = sanitizeCell(newCellText);
  let updated: MarkdownTableData;
  if (rowIndex === 0) {
    const headers = [...table.headers];
    headers[colIndex] = clean;
    updated = { ...table, headers };
  } else {
    const bodyIdx = rowIndex - 1;
    if (bodyIdx < 0 || bodyIdx >= table.rows.length) return { text, cursor: text.length, focusCell: null };
    const rows = table.rows.map((r, i) => (i === bodyIdx ? r.map((c, j) => (j === colIndex ? clean : c)) : r));
    updated = { ...table, rows };
  }
  return replaceTable(text, table, updated, { tableStartOffset: table.startOffset, rowIndex, colIndex });
}

export function insertTableRow(
  text: string,
  tableStartOffset: number,
  afterVisualRowIndex: number
): TableMutationResult {
  const table = findTableByStart(text, tableStartOffset);
  if (!table) return { text, cursor: text.length, focusCell: null };
  const bodyIdx = Math.max(0, Math.min(afterVisualRowIndex, table.rows.length));
  const rows = [...table.rows];
  rows.splice(bodyIdx, 0, Array.from({ length: table.headers.length }, () => ''));
  return replaceTable(text, table, { ...table, rows }, {
    tableStartOffset: table.startOffset,
    rowIndex: bodyIdx + 1,
    colIndex: 0,
  });
}

export function deleteTableRow(
  text: string,
  tableStartOffset: number,
  visualRowIndex: number
): TableMutationResult {
  const table = findTableByStart(text, tableStartOffset);
  if (!table) return { text, cursor: text.length, focusCell: null };
  if (visualRowIndex <= 0 || table.rows.length <= 1) {
    return { text, cursor: table.endOffset, focusCell: { tableStartOffset: table.startOffset, rowIndex: Math.max(0, visualRowIndex), colIndex: 0 } };
  }
  const bodyIdx = visualRowIndex - 1;
  if (bodyIdx < 0 || bodyIdx >= table.rows.length) return { text, cursor: text.length, focusCell: null };
  const rows = table.rows.filter((_, i) => i !== bodyIdx);
  const nextVisualRow = Math.max(0, Math.min(bodyIdx, rows.length - 1) + 1);
  return replaceTable(text, table, { ...table, rows }, {
    tableStartOffset: table.startOffset,
    rowIndex: nextVisualRow,
    colIndex: 0,
  });
}

export function insertTableColumn(
  text: string,
  tableStartOffset: number,
  afterColIndex: number,
  activeRowIndex = 0
): TableMutationResult {
  const table = findTableByStart(text, tableStartOffset);
  if (!table) return { text, cursor: text.length, focusCell: null };
  const insertAt = Math.max(0, Math.min(afterColIndex + 1, table.headers.length));
  const headers = [...table.headers];
  headers.splice(insertAt, 0, '');
  const alignments = [...table.alignments];
  alignments.splice(insertAt, 0, 'LEFT');
  const rows = table.rows.map((r) => {
    const next = [...r];
    next.splice(insertAt, 0, '');
    return next;
  });
  return replaceTable(text, table, { ...table, headers, alignments, rows }, {
    tableStartOffset: table.startOffset,
    rowIndex: Math.max(0, Math.min(activeRowIndex, rows.length)),
    colIndex: insertAt,
  });
}

export function deleteTableColumn(
  text: string,
  tableStartOffset: number,
  colIndex: number,
  activeRowIndex = 0
): TableMutationResult {
  const table = findTableByStart(text, tableStartOffset);
  if (!table) return { text, cursor: text.length, focusCell: null };
  if (table.headers.length <= 1 || colIndex < 0 || colIndex >= table.headers.length) {
    return { text, cursor: table.endOffset, focusCell: { tableStartOffset: table.startOffset, rowIndex: activeRowIndex, colIndex: 0 } };
  }
  const headers = table.headers.filter((_, i) => i !== colIndex);
  const alignments = table.alignments.filter((_, i) => i !== colIndex);
  const rows = table.rows.map((r) => r.filter((_, i) => i !== colIndex));
  return replaceTable(text, table, { ...table, headers, alignments, rows }, {
    tableStartOffset: table.startOffset,
    rowIndex: Math.max(0, Math.min(activeRowIndex, rows.length)),
    colIndex: Math.min(colIndex, headers.length - 1),
  });
}

export function setTableColumnAlignment(
  text: string,
  tableStartOffset: number,
  colIndex: number,
  alignment: TableColumnAlignment,
  activeRowIndex = 0
): TableMutationResult {
  const table = findTableByStart(text, tableStartOffset);
  if (!table || colIndex < 0 || colIndex >= table.headers.length) {
    return { text, cursor: text.length, focusCell: null };
  }
  const alignments = table.alignments.map((a, i) => (i === colIndex ? alignment : a));
  return replaceTable(text, table, { ...table, alignments }, {
    tableStartOffset: table.startOffset,
    rowIndex: Math.max(0, Math.min(activeRowIndex, table.rows.length)),
    colIndex,
  });
}

export function deleteMarkdownTable(text: string, tableStartOffset: number): TableMutationResult {
  const table = findTableByStart(text, tableStartOffset);
  if (!table) return { text, cursor: text.length, focusCell: null };
  let start = table.startOffset;
  let end = table.endOffset;
  if (end < text.length && text[end] === '\n') end++;
  else if (start > 0 && text[start - 1] === '\n') start--;
  const nextText = text.slice(0, start) + text.slice(end);
  return { text: nextText, cursor: Math.min(start, nextText.length), focusCell: null };
}
