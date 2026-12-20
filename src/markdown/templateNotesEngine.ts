import { DAILY_NOTE_LABEL } from '../daily/dailyNotesEngine';
import type { BreadcrumbItem } from '../data/vaultModels';
import {
  TEMPLATE_LABEL,
  REMINDER_LABEL,
  deduplicateLabels,
  isTemplateNote,
  parseNoteDocument,
  sanitizeLabel,
  serializeNoteDocument,
  updateLabelsInRawContent,
} from './noteLabelParser';

export const DEFAULT_TEMPLATE_FOLDER_NAME = 'Templates';
export const STARTER_DAILY_JOURNAL_TITLE = 'Daily Journal';

export const BUILT_IN_LABELS: string[] = [DAILY_NOTE_LABEL, REMINDER_LABEL, TEMPLATE_LABEL];
export const RESERVED_AUTO_LABELS: string[] = [REMINDER_LABEL];

export function isBuiltInLabel(label: string): boolean {
  const clean = sanitizeLabel(label);
  if (!clean) return false;
  return BUILT_IN_LABELS.some((l) => l.toLowerCase() === clean.toLowerCase());
}

export function isReservedAutoLabel(label: string): boolean {
  const clean = sanitizeLabel(label);
  if (!clean) return false;
  return RESERVED_AUTO_LABELS.some((l) => l.toLowerCase() === clean.toLowerCase());
}

export function isTemplateFolderName(name: string): boolean {
  return name.trim().toLowerCase() === DEFAULT_TEMPLATE_FOLDER_NAME.toLowerCase();
}

export function ensureTemplateLabel(labels: string[]): string[] {
  const existing = deduplicateLabels(labels);
  return isTemplateNote(existing) ? existing : [...existing, TEMPLATE_LABEL];
}

export function addTemplateLabelIfMissing(rawContent: string): { content: string; modified: boolean } {
  const parsed = parseNoteDocument(rawContent);
  if (isTemplateNote(parsed.labels)) {
    return { content: rawContent, modified: false };
  }
  return {
    content: updateLabelsInRawContent(rawContent, ensureTemplateLabel(parsed.labels)),
    modified: true,
  };
}

export function isInsideTemplateBreadcrumbs(
  breadcrumbs: BreadcrumbItem[],
  templateFolderId: string | null
): boolean {
  if (breadcrumbs.length <= 1) return false;
  if (templateFolderId && breadcrumbs.some((b) => b.folderId === templateFolderId)) return true;
  return isTemplateFolderName(breadcrumbs[1].name);
}

export function buildStarterDailyJournalContent(createdDateIso: string): string {
  const body = `## Today's Intention
> What would make today feel meaningful and complete?

## Top Priorities
- [ ] 
- [ ] 
- [ ] 

## Journal & Notes


## Evening Reflection
- **Highlights:** 
- **Gratitude:** 
- **Tomorrow's First Step:** `;
  return serializeNoteDocument(body, [TEMPLATE_LABEL], [], createdDateIso);
}
