import { Download, Edit3, FolderInput, Tag, Trash2 } from 'lucide-react';
import type { FolderRef, NoteRef } from '../data/vaultModels';
import { formatBytes, formatShortDate } from '../data/vaultRepository';
import { ModalShell } from './ModalShell';

export function NoteActionsSheet({
  open,
  note,
  onClose,
  onManageLabels,
  onRename,
  onMove,
  onExportMd,
  onDelete,
}: {
  open: boolean;
  note: NoteRef | null;
  onClose: () => void;
  onManageLabels: (note: NoteRef) => void;
  onRename: (note: NoteRef) => void;
  onMove: (note: NoteRef) => void;
  onExportMd: (note: NoteRef) => void;
  onDelete: (note: NoteRef) => void;
}) {
  if (!note) return null;
  const actions = [
    { label: 'Labels', icon: Tag, onClick: () => onManageLabels(note) },
    { label: 'Rename', icon: Edit3, onClick: () => onRename(note) },
    { label: 'Move to Folder', icon: FolderInput, onClick: () => onMove(note) },
    { label: 'Download .md', icon: Download, onClick: () => onExportMd(note) },
  ];

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={note.title}
      subtitle={`${note.folderDisplayName} · ${formatShortDate(note.lastModified)} · ${formatBytes(note.sizeBytes)}`}
      maxWidthClass="max-w-sm"
    >
      <div className="space-y-1">
        {actions.map(({ label, icon: Icon, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              onClose();
              onClick();
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[var(--folio-ink)] hover:bg-[var(--folio-surface-container)] transition-colors"
          >
            <Icon className="w-4 h-4 text-[var(--folio-primary)]" />
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            onClose();
            onDelete(note);
          }}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[var(--folio-error)] hover:bg-[var(--folio-error-container)]/50 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          Delete Note
        </button>
      </div>
    </ModalShell>
  );
}

export function FolderActionsSheet({
  open,
  folder,
  onClose,
  onRename,
  onDelete,
}: {
  open: boolean;
  folder: FolderRef | null;
  onClose: () => void;
  onRename: (folder: FolderRef) => void;
  onDelete: (folder: FolderRef) => void;
}) {
  if (!folder) return null;
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={folder.name}
      subtitle={folder.itemCount !== null ? `${folder.itemCount} item${folder.itemCount === 1 ? '' : 's'}` : undefined}
      maxWidthClass="max-w-sm"
    >
      <div className="space-y-1">
        <button
          type="button"
          onClick={() => {
            onClose();
            onRename(folder);
          }}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[var(--folio-ink)] hover:bg-[var(--folio-surface-container)] transition-colors"
        >
          <Edit3 className="w-4 h-4 text-[var(--folio-primary)]" />
          Rename Folder
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onDelete(folder);
          }}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[var(--folio-error)] hover:bg-[var(--folio-error-container)]/50 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          Delete Folder
        </button>
      </div>
    </ModalShell>
  );
}
