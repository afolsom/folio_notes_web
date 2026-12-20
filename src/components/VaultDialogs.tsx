import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Download,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Trash2,
  Upload,
} from 'lucide-react';
import type { MoveFolderTarget, RecentExternalVault, VaultSource } from '../data/vaultModels';
import { supportsDirectoryPicker } from '../data/vaultRepository';
import { ModalShell } from './ModalShell';

export function CreateFolderDialog({
  open,
  onClose,
  onCreate,
  parentName,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string) => void;
  parentName: string;
}) {
  const [name, setName] = useState('');
  useEffect(() => {
    if (open) setName('');
  }, [open]);

  const submit = () => {
    const clean = name.trim();
    if (!clean) return;
    onCreate(clean);
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="New Folder"
      subtitle={`Inside ${parentName}`}
      maxWidthClass="max-w-sm"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full text-sm font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!name.trim()}
            className="px-4 py-2 rounded-full bg-[var(--folio-primary)] text-[var(--folio-on-primary)] text-sm font-semibold disabled:opacity-40"
          >
            Create
          </button>
        </>
      }
    >
      <input
        type="text"
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            submit();
          }
        }}
        placeholder="Folder name"
        className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--folio-surface-container)] border border-[var(--folio-outline)] text-sm text-[var(--folio-ink)]"
      />
    </ModalShell>
  );
}

export function RenameDialog({
  open,
  onClose,
  title,
  initialValue,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  initialValue: string;
  onConfirm: (nextName: string) => void;
}) {
  const [value, setValue] = useState(initialValue);
  useEffect(() => {
    if (open) setValue(initialValue);
  }, [open, initialValue]);

  const submit = () => {
    const clean = value.trim();
    if (!clean) return;
    onConfirm(clean);
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={title}
      maxWidthClass="max-w-sm"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full text-sm font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!value.trim()}
            className="px-4 py-2 rounded-full bg-[var(--folio-primary)] text-[var(--folio-on-primary)] text-sm font-semibold disabled:opacity-40"
          >
            Save
          </button>
        </>
      }
    >
      <input
        type="text"
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            submit();
          }
        }}
        className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--folio-surface-container)] border border-[var(--folio-outline)] text-sm text-[var(--folio-ink)]"
      />
    </ModalShell>
  );
}

export function DeleteConfirmDialog({
  open,
  onClose,
  title,
  message,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  message: string;
  onConfirm: () => void;
}) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={title}
      maxWidthClass="max-w-sm"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full text-sm font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="px-4 py-2 rounded-full bg-[var(--folio-error)] text-white text-sm font-semibold hover:opacity-90"
          >
            Delete
          </button>
        </>
      }
    >
      <p className="text-sm text-[var(--folio-ink-muted)] leading-relaxed">{message}</p>
    </ModalShell>
  );
}

export function MoveNoteDialog({
  open,
  onClose,
  noteTitle,
  currentFolderId,
  targets,
  onMove,
}: {
  open: boolean;
  onClose: () => void;
  noteTitle: string;
  currentFolderId: string;
  targets: MoveFolderTarget[];
  onMove: (targetFolderId: string) => void;
}) {
  return (
    <ModalShell open={open} onClose={onClose} title="Move Note" subtitle={noteTitle} maxWidthClass="max-w-sm">
      <div className="divide-y divide-[var(--folio-outline-variant)] rounded-2xl border border-[var(--folio-outline)] overflow-hidden">
        {targets.map((target) => {
          const isCurrent = target.folderId === currentFolderId;
          return (
            <button
              key={target.folderId}
              type="button"
              onClick={() => {
                if (!isCurrent) onMove(target.folderId);
                onClose();
              }}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-[var(--folio-surface-container)] transition-colors"
              style={{ paddingLeft: `${14 + target.depth * 18}px` }}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Folder className="w-4 h-4 text-[var(--folio-folder-icon)] shrink-0" />
                <span className="text-sm text-[var(--folio-ink)] truncate">{target.displayName}</span>
              </span>
              {isCurrent && <Check className="w-4 h-4 text-[var(--folio-primary)] shrink-0" />}
            </button>
          );
        })}
      </div>
    </ModalShell>
  );
}

export function DailyNotesFolderDialog({
  open,
  onClose,
  currentDisplayName,
  targets,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  currentDisplayName: string;
  targets: MoveFolderTarget[];
  onSelect: (folderId: string, displayName: string) => void;
}) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Daily Notes Folder"
      subtitle={`Currently: ${currentDisplayName}`}
      maxWidthClass="max-w-sm"
    >
      <div className="divide-y divide-[var(--folio-outline-variant)] rounded-2xl border border-[var(--folio-outline)] overflow-hidden">
        {targets.map((target) => {
          const selected = target.displayName.toLowerCase() === currentDisplayName.toLowerCase();
          return (
            <button
              key={target.folderId}
              type="button"
              onClick={() => {
                onSelect(target.folderId, target.displayName);
                onClose();
              }}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-[var(--folio-surface-container)] transition-colors"
              style={{ paddingLeft: `${14 + target.depth * 18}px` }}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Calendar className="w-4 h-4 text-[var(--folio-secondary)] shrink-0" />
                <span className="text-sm text-[var(--folio-ink)] truncate">{target.displayName}</span>
              </span>
              {selected && <Check className="w-4 h-4 text-[var(--folio-primary)] shrink-0" />}
            </button>
          );
        })}
      </div>
    </ModalShell>
  );
}

export function VaultSwitcherSheet({
  open,
  onClose,
  activeSource,
  recentExternalVaults,
  dailyPrefDisplay,
  onSwitchLocal,
  onLinkNewFolder,
  onOpenRecent,
  onForgetRecent,
  onOpenDailyFolderPicker,
  onExportBackup,
  onImportFiles,
}: {
  open: boolean;
  onClose: () => void;
  activeSource: VaultSource;
  recentExternalVaults: RecentExternalVault[];
  dailyPrefDisplay: string;
  onSwitchLocal: () => void;
  onLinkNewFolder: () => void;
  onOpenRecent: (id: string) => void;
  onForgetRecent: (id: string) => void;
  onOpenDailyFolderPicker: () => void;
  onExportBackup: () => void;
  onImportFiles: (files: FileList) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canLinkFolder = supportsDirectoryPicker();

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Vaults & Storage"
      subtitle="Keep notes in this browser or link a real local folder"
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-wider font-semibold text-[var(--folio-ink-subtle)]">
            Active & Recent Vaults
          </p>

          <button
            type="button"
            onClick={() => {
              onSwitchLocal();
              onClose();
            }}
            className={`w-full flex items-center justify-between gap-3 p-3 rounded-2xl border text-left transition-colors ${
              activeSource.kind === 'local'
                ? 'bg-[var(--folio-primary-container)]/55 border-[var(--folio-primary)]/40'
                : 'bg-[var(--folio-surface-lowest)] border-[var(--folio-outline)] hover:bg-[var(--folio-surface-container)]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[var(--folio-primary-container)] text-[var(--folio-primary)] flex items-center justify-center shrink-0">
                <HardDrive className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--folio-ink)]">Device Vault</div>
                <div className="text-xs text-[var(--folio-ink-muted)] truncate">
                  Saved privately in this browser (IndexedDB)
                </div>
              </div>
            </div>
            {activeSource.kind === 'local' && <Check className="w-4 h-4 text-[var(--folio-primary)] shrink-0" />}
          </button>

          {recentExternalVaults.map((v) => {
            const isActive = activeSource.kind === 'directory' && activeSource.id === v.id;
            return (
              <div
                key={v.id}
                className={`flex items-center gap-2 p-2.5 rounded-2xl border transition-colors ${
                  isActive
                    ? 'bg-[var(--folio-primary-container)]/55 border-[var(--folio-primary)]/40'
                    : 'bg-[var(--folio-surface-lowest)] border-[var(--folio-outline)] hover:bg-[var(--folio-surface-container)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onOpenRecent(v.id);
                    onClose();
                  }}
                  className="flex-1 flex items-center gap-3 min-w-0 text-left"
                >
                  <div className="w-9 h-9 rounded-xl bg-[var(--folio-folder-bg)] text-[var(--folio-folder-icon)] flex items-center justify-center shrink-0">
                    <FolderOpen className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--folio-ink)] truncate">{v.displayName}</div>
                    <div className="text-xs text-[var(--folio-ink-muted)] truncate">{v.providerLabel}</div>
                  </div>
                </button>
                {isActive ? (
                  <Check className="w-4 h-4 text-[var(--folio-primary)] mr-1 shrink-0" />
                ) : (
                  <button
                    type="button"
                    onClick={() => onForgetRecent(v.id)}
                    className="p-1.5 rounded-full text-[var(--folio-ink-subtle)] hover:text-[var(--folio-error)] hover:bg-[var(--folio-error-container)]/40"
                    aria-label="Forget folder"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          disabled={!canLinkFolder}
          onClick={() => {
            onLinkNewFolder();
            onClose();
          }}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-dashed border-[var(--folio-primary)] text-[var(--folio-primary)] text-sm font-semibold hover:bg-[var(--folio-primary-container)]/35 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
        >
          <FolderPlus className="w-4 h-4" />
          {canLinkFolder ? 'Link New Local / Synced Folder' : 'Folder Linking Requires Chrome / Edge'}
        </button>

        <div className="pt-2 border-t border-[var(--folio-outline-variant)] space-y-2">
          <p className="text-[11px] uppercase tracking-wider font-semibold text-[var(--folio-ink-subtle)]">
            Daily Notes & Backup
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenDailyFolderPicker();
            }}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--folio-surface-container)] hover:bg-[var(--folio-surface-high)] transition-colors text-left"
          >
            <span className="flex items-center gap-2.5 text-sm text-[var(--folio-ink)]">
              <Calendar className="w-4 h-4 text-[var(--folio-secondary)]" />
              Daily Notes folder
            </span>
            <span className="text-xs font-medium text-[var(--folio-primary)]">{dailyPrefDisplay}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onExportBackup();
                onClose();
              }}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[var(--folio-surface-container)] hover:bg-[var(--folio-surface-high)] text-xs font-semibold text-[var(--folio-ink)] transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[var(--folio-primary)]" />
              Export Backup
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[var(--folio-surface-container)] hover:bg-[var(--folio-surface-high)] text-xs font-semibold text-[var(--folio-ink)] transition-colors"
            >
              <Upload className="w-3.5 h-3.5 text-[var(--folio-secondary)]" />
              Import .md / JSON
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".md,.markdown,.txt,.json"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onImportFiles(e.target.files);
                onClose();
              }
              e.target.value = '';
            }}
          />
        </div>
      </div>
    </ModalShell>
  );
}
