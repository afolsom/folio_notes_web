import { memo, useState } from 'react';
import { Bell, Calendar, Check, FileText, Lock, Plus, Tag, Trash2, X } from 'lucide-react';
import { isReminderLabel, sanitizeLabel } from '../markdown/noteLabelParser';
import { isBuiltInLabel, isReservedAutoLabel } from '../markdown/templateNotesEngine';
import { ModalShell } from './ModalShell';

export const NoteLabelPill = memo(function NoteLabelPill({
  label,
  onClick,
  onRemove,
  compact = false,
}: {
  label: string;
  onClick?: () => void;
  onRemove?: () => void;
  compact?: boolean;
}) {
  const lower = label.toLowerCase();
  const isDaily = lower === 'daily note';
  const isReminder = lower === 'reminder';
  const isTemplate = lower === 'template';

  const colorClasses = isReminder
    ? 'bg-[var(--folio-reminder-bg)] text-[var(--folio-reminder-ink)] border-[var(--folio-reminder-ink)]/20'
    : isDaily
    ? 'bg-[var(--folio-secondary-container)] text-[var(--folio-on-secondary-container)] border-[var(--folio-secondary)]/20'
    : isTemplate
    ? 'bg-[var(--folio-primary-container)] text-[var(--folio-on-primary-container)] border-[var(--folio-primary)]/20'
    : 'bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)] border-[var(--folio-outline)]';

  const Icon = isReminder ? Bell : isDaily ? Calendar : isTemplate ? FileText : Tag;

  return (
    <span
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-full border font-medium whitespace-nowrap ${colorClasses} ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs'
      } ${onClick ? 'cursor-pointer hover:opacity-85 transition-opacity' : ''}`}
    >
      <Icon className="w-3 h-3 shrink-0" />
      <span>{label}</span>
      {onRemove && !isReminderLabel(label) && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="ml-0.5 rounded-full hover:bg-black/10 p-0.5 transition-colors"
          aria-label={`Remove label ${label}`}
        >
          <X className="w-2.5 h-2.5" />
        </button>
      )}
    </span>
  );
});

export function LabelFilterPill({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
        selected
          ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)] border-[var(--folio-primary)]'
          : 'bg-[var(--folio-surface-lowest)] text-[var(--folio-ink-muted)] border-[var(--folio-outline)] hover:bg-[var(--folio-surface-container)]'
      }`}
    >
      {selected ? <Check className="w-3 h-3" /> : <Tag className="w-3 h-3 opacity-70" />}
      <span>{label}</span>
    </button>
  );
}

export function NoteLabelPickerSheet({
  open,
  onClose,
  noteTitle,
  availableLabels,
  selectedLabels,
  onToggleLabel,
  onAddNewLabel,
}: {
  open: boolean;
  onClose: () => void;
  noteTitle: string;
  availableLabels: string[];
  selectedLabels: string[];
  onToggleLabel: (label: string) => void;
  onAddNewLabel: (raw: string) => void;
}) {
  const [draft, setDraft] = useState('');
  const selectedSet = new Set(selectedLabels.map((l) => l.toLowerCase()));

  const handleAdd = () => {
    const clean = sanitizeLabel(draft);
    if (!clean) return;
    if (isReservedAutoLabel(clean)) {
      setDraft('');
      return;
    }
    onAddNewLabel(clean);
    setDraft('');
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Labels"
      subtitle={noteTitle}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-full bg-[var(--folio-primary)] text-[var(--folio-on-primary)] text-sm font-semibold hover:opacity-90"
        >
          Done
        </button>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder="Create new label…"
            className="flex-1 px-3.5 py-2 rounded-xl bg-[var(--folio-surface-container)] border border-[var(--folio-outline)] text-sm text-[var(--folio-ink)] placeholder:text-[var(--folio-ink-subtle)]"
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={!sanitizeLabel(draft) || isReservedAutoLabel(draft)}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[var(--folio-primary)] text-[var(--folio-on-primary)] text-sm font-semibold disabled:opacity-40"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {availableLabels.map((label) => {
            const isSelected = selectedSet.has(label.toLowerCase());
            const isAuto = isReservedAutoLabel(label);
            return (
              <button
                key={label}
                type="button"
                disabled={isAuto}
                onClick={() => onToggleLabel(label)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  isAuto
                    ? 'opacity-65 cursor-not-allowed bg-[var(--folio-reminder-bg)] text-[var(--folio-reminder-ink)] border-[var(--folio-reminder-ink)]/25'
                    : isSelected
                    ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)] border-[var(--folio-primary)]'
                    : 'bg-[var(--folio-surface-container)] text-[var(--folio-ink)] border-[var(--folio-outline)] hover:border-[var(--folio-primary)]'
                }`}
              >
                {isAuto ? (
                  <Lock className="w-3 h-3" />
                ) : isSelected ? (
                  <Check className="w-3 h-3" />
                ) : (
                  <Tag className="w-3 h-3 opacity-60" />
                )}
                <span>{label}</span>
                {isAuto && <span className="text-[10px] opacity-80">Auto</span>}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-[var(--folio-ink-muted)]">
          The <span className="font-semibold">reminder</span> label is automatically added whenever a note contains a <code className="font-mono-code">!@YYYY-MM-DD</code> reminder date.
        </p>
      </div>
    </ModalShell>
  );
}

export function ManageLabelsSheet({
  open,
  onClose,
  availableLabels,
  onAddLabel,
  onRemoveCustomLabel,
}: {
  open: boolean;
  onClose: () => void;
  availableLabels: string[];
  onAddLabel: (raw: string) => void;
  onRemoveCustomLabel: (label: string) => void;
}) {
  const [draft, setDraft] = useState('');

  const handleAdd = () => {
    const clean = sanitizeLabel(draft);
    if (!clean || isReservedAutoLabel(clean)) return;
    onAddLabel(clean);
    setDraft('');
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Manage Labels"
      subtitle="Built-in labels stay across all vaults; custom labels are saved per vault."
      footer={
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-full bg-[var(--folio-primary)] text-[var(--folio-on-primary)] text-sm font-semibold"
        >
          Done
        </button>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder="New vault label…"
            className="flex-1 px-3.5 py-2 rounded-xl bg-[var(--folio-surface-container)] border border-[var(--folio-outline)] text-sm text-[var(--folio-ink)] placeholder:text-[var(--folio-ink-subtle)]"
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={!sanitizeLabel(draft) || isReservedAutoLabel(draft)}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[var(--folio-primary)] text-[var(--folio-on-primary)] text-sm font-semibold disabled:opacity-40"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>

        <div className="divide-y divide-[var(--folio-outline-variant)] rounded-2xl border border-[var(--folio-outline)] overflow-hidden">
          {availableLabels.map((label) => {
            const builtIn = isBuiltInLabel(label);
            const auto = isReservedAutoLabel(label);
            return (
              <div
                key={label}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[var(--folio-surface-lowest)]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <NoteLabelPill label={label} compact />
                  {auto && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[var(--folio-ink-muted)]">
                      <Lock className="w-3 h-3" /> Auto
                    </span>
                  )}
                  {builtIn && !auto && (
                    <span className="text-[11px] text-[var(--folio-ink-subtle)]">Built-in</span>
                  )}
                </div>
                {!builtIn && (
                  <button
                    type="button"
                    onClick={() => onRemoveCustomLabel(label)}
                    className="p-1.5 rounded-full text-[var(--folio-ink-muted)] hover:text-[var(--folio-error)] hover:bg-[var(--folio-error-container)]/50 transition-colors"
                    aria-label={`Remove ${label}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </ModalShell>
  );
}
