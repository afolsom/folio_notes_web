import { extractReminderIsoDates } from './markdownDateEngine';

export const TEMPLATE_LABEL = 'template';
export const REMINDER_LABEL = 'reminder';

export interface ParsedNoteDocument {
  labels: string[];
  body: string;
  otherFrontmatterLines: string[];
  createdDate: string | null;
}

export function isTemplateNote(labels: string[]): boolean {
  return labels.some((l) => l.toLowerCase() === TEMPLATE_LABEL);
}

export function isReminderLabel(label: string): boolean {
  return sanitizeLabel(label).toLowerCase() === REMINDER_LABEL;
}

export function hasReminderLabel(labels: string[]): boolean {
  return labels.some((l) => l.toLowerCase() === REMINDER_LABEL);
}

export function sanitizeLabel(raw: string): string {
  return raw
    .trim()
    .replace(/^#/, '')
    .replace(/[\r\n,[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 36);
}

export function deduplicateLabels(rawLabels: Iterable<string>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of rawLabels) {
    const clean = sanitizeLabel(raw);
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  }
  return result;
}

export function syncReminderLabel(labels: string[], body: string): string[] {
  const hasActive = extractReminderIsoDates(body).length > 0;
  const without = deduplicateLabels(labels).filter((l) => !isReminderLabel(l));
  return hasActive ? [...without, REMINDER_LABEL] : without;
}

function findFrontmatterClosingLine(normalized: string): number {
  let pos = 4;
  while (pos <= normalized.length) {
    const nl = normalized.indexOf('\n', pos);
    const end = nl === -1 ? normalized.length : nl;
    if (normalized.slice(pos, end).trim() === '---') return pos;
    if (nl === -1) break;
    pos = nl + 1;
  }
  return -1;
}

function unquoteYaml(raw: string): string {
  if (
    raw.length >= 2 &&
    ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'")))
  ) {
    return raw.slice(1, -1).replace(/\\"/g, '"');
  }
  return raw;
}

function parseInlineYamlList(rawValue: string): string[] {
  const trimmed = rawValue.trim();
  const inner = trimmed.startsWith('[') && trimmed.endsWith(']') ? trimmed.slice(1, -1) : trimmed;
  return inner
    .split(',')
    .map((p) => unquoteYaml(p.trim()))
    .filter(Boolean);
}

function needsYamlQuotes(label: string): boolean {
  return /[:#"'{}[\]&*!|>%]/.test(label);
}

export function parseNoteDocument(rawContent: string, syncReminderLabels = true): ParsedNoteDocument {
  const normalized = rawContent.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    return {
      labels: syncReminderLabels ? syncReminderLabel([], rawContent) : [],
      body: rawContent,
      otherFrontmatterLines: [],
      createdDate: null,
    };
  }

  const closeIdx = findFrontmatterClosingLine(normalized);
  if (closeIdx === -1) {
    return {
      labels: syncReminderLabels ? syncReminderLabel([], rawContent) : [],
      body: rawContent,
      otherFrontmatterLines: [],
      createdDate: null,
    };
  }

  const fmBlock = normalized.slice(4, closeIdx);
  let afterClose = closeIdx + 4;
  if (afterClose < normalized.length && normalized[afterClose] === '\n') afterClose++;
  const body = afterClose <= normalized.length ? normalized.slice(afterClose) : '';

  const labels: string[] = [];
  const otherLines: string[] = [];
  let explicitCreated: string | null = null;
  let fallbackCreated: string | null = null;

  const lines = fmBlock.split('\n');
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    const lower = trimmed.toLowerCase();
    if (lower.startsWith('labels:') || lower.startsWith('tags:')) {
      const afterColon = trimmed.slice(trimmed.indexOf(':') + 1).trim();
      if (afterColon) {
        labels.push(...parseInlineYamlList(afterColon));
        i++;
      } else {
        i++;
        while (i < lines.length) {
          const itemTrimmed = lines[i].trim();
          if (itemTrimmed.startsWith('- ')) {
            labels.push(unquoteYaml(itemTrimmed.slice(2).trim()));
            i++;
          } else if (!itemTrimmed) {
            i++;
          } else {
            break;
          }
        }
      }
    } else if (lower.startsWith('created_date:')) {
      const rawDate = unquoteYaml(trimmed.slice(trimmed.indexOf(':') + 1).trim());
      if (rawDate) explicitCreated = rawDate;
      i++;
    } else {
      if (lower.startsWith('created:') || lower.startsWith('date:')) {
        const rawDate = unquoteYaml(trimmed.slice(trimmed.indexOf(':') + 1).trim());
        if (rawDate && !fallbackCreated) fallbackCreated = rawDate;
      }
      if (trimmed) otherLines.push(line);
      i++;
    }
  }

  return {
    labels: syncReminderLabels ? syncReminderLabel(labels, body) : deduplicateLabels(labels),
    body,
    otherFrontmatterLines: otherLines,
    createdDate: explicitCreated ?? fallbackCreated,
  };
}

export function serializeNoteDocument(
  body: string,
  labels: string[],
  otherFrontmatterLines: string[] = [],
  createdDate: string | null = null
): string {
  const cleanLabels = syncReminderLabel(labels, body);
  const cleanCreated = (createdDate ?? '').trim() || null;
  if (cleanLabels.length === 0 && otherFrontmatterLines.length === 0 && !cleanCreated) {
    return body;
  }
  const parts: string[] = ['---'];
  if (cleanCreated) parts.push(`created_date: ${cleanCreated}`);
  for (const line of otherFrontmatterLines) parts.push(line);
  if (cleanLabels.length > 0) {
    parts.push('labels:');
    for (const label of cleanLabels) {
      const escaped = needsYamlQuotes(label) ? `"${label.replace(/"/g, '\\"')}"` : label;
      parts.push(`  - ${escaped}`);
    }
  }
  parts.push('---');
  return `${parts.join('\n')}\n${body}`;
}

export function updateLabelsInRawContent(rawContent: string, newLabels: string[]): string {
  const parsed = parseNoteDocument(rawContent);
  return serializeNoteDocument(parsed.body, newLabels, parsed.otherFrontmatterLines, parsed.createdDate);
}

export function matchesAllLabels(noteLabels: string[], requiredLabels: Set<string>): boolean {
  if (requiredLabels.size === 0) return true;
  const lowerSet = new Set(noteLabels.map((l) => l.toLowerCase()));
  for (const req of requiredLabels) {
    if (!lowerSet.has(req.toLowerCase())) return false;
  }
  return true;
}
