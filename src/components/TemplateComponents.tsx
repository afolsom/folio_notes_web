import { FilePlus, FileText } from 'lucide-react';
import type { NoteRef } from '../data/vaultModels';
import { ModalShell } from './ModalShell';

export function TemplatePickerSheet({
  open,
  onClose,
  templates,
  mode,
  onSelectTemplate,
  onOpenTemplatesFolder,
}: {
  open: boolean;
  onClose: () => void;
  templates: NoteRef[];
  mode: 'insert' | 'create';
  onSelectTemplate: (template: NoteRef) => void;
  onOpenTemplatesFolder?: () => void;
}) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={mode === 'insert' ? 'Insert Template' : 'New from Template'}
      subtitle={
        mode === 'insert'
          ? 'Append a template into this note'
          : 'Create a new note initialized from a template'
      }
      footer={
        onOpenTemplatesFolder && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenTemplatesFolder();
            }}
            className="text-xs font-semibold text-[var(--folio-primary)] hover:underline"
          >
            Open Templates Folder
          </button>
        )
      }
    >
      {templates.length === 0 ? (
        <div className="py-8 text-center space-y-2">
          <FileText className="w-8 h-8 mx-auto text-[var(--folio-ink-subtle)]" />
          <p className="text-sm text-[var(--folio-ink-muted)]">
            No templates yet. Add the <span className="font-semibold">template</span> label to any note or put it in the <span className="font-semibold">Templates</span> folder.
          </p>
        </div>
      ) : (
        <div className="grid gap-2">
          {templates.map((tmpl) => (
            <button
              key={tmpl.id}
              type="button"
              onClick={() => {
                onSelectTemplate(tmpl);
                onClose();
              }}
              className="w-full flex items-start gap-3 p-3.5 rounded-2xl bg-[var(--folio-surface-container)]/60 border border-[var(--folio-outline-variant)] hover:border-[var(--folio-primary)] transition-colors text-left"
            >
              <div className="w-9 h-9 rounded-xl bg-[var(--folio-primary-container)] text-[var(--folio-primary)] flex items-center justify-center shrink-0">
                <FilePlus className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-[var(--folio-ink)] truncate">{tmpl.title}</div>
                {tmpl.previewSnippet && (
                  <p className="text-xs text-[var(--folio-ink-muted)] mt-0.5 line-clamp-2">
                    {tmpl.previewSnippet}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </ModalShell>
  );
}
