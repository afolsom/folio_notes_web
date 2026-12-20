import { useMemo } from 'react';
import {
  Bell,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  FileText,
  Folder,
  Plus,
  RefreshCw,
} from 'lucide-react';
import {
  WEEKDAY_HEADERS,
  buildMonthGridCells,
  dayKey,
  dayToMonth,
  formatDayFullHeading,
  formatDayShortLabel,
  formatMonthYear,
  isSameDay,
  nextMonth,
  previousMonth,
  todayCalendarDay,
} from '../daily/dailyNotesEngine';
import type { FolioStore } from '../hooks/useFolioStore';
import { NoteLabelPill } from '../components/LabelComponents';
import { PWAInstallButton } from '../components/PWAInstallButton';

export function CalendarScreen({
  store,
  onOpenDailyFolderPicker,
}: {
  store: FolioStore;
  onOpenDailyFolderPicker: () => void;
}) {
  const today = useMemo(() => todayCalendarDay(), []);
  const cells = useMemo(() => buildMonthGridCells(store.calendarMonth), [store.calendarMonth]);
  const selectedKey = dayKey(store.selectedCalendarDay);
  const dayDailyNotes = store.dailyNotesByDay.get(selectedKey) ?? [];
  const dayReminderNotes = store.reminderNotesByDay.get(selectedKey) ?? [];

  const jumpToToday = () => {
    store.setSelectedCalendarDay(today);
    store.setCalendarMonth(dayToMonth(today));
  };

  return (
    <div className="relative flex flex-col h-full bg-[var(--folio-paper)] text-[var(--folio-ink)]">
      {/* Header */}
      <header className="shrink-0 px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-2 border-b border-[var(--folio-outline-variant)]/70">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="font-editorial text-[24px] leading-none font-semibold tracking-tight shrink-0">
            Calendar
          </h1>
          <button
            type="button"
            onClick={onOpenDailyFolderPicker}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--folio-surface-container)] border border-[var(--folio-outline)] text-[11px] font-medium text-[var(--folio-ink-muted)] hover:border-[var(--folio-primary)] truncate"
            title="Change daily notes folder"
          >
            <Folder className="w-3 h-3 text-[var(--folio-secondary)] shrink-0" />
            <span className="truncate max-w-[110px]">{store.dailyPrefDisplay}</span>
          </button>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={jumpToToday}
            className="px-2.5 py-1 rounded-full bg-[var(--folio-secondary-container)] text-[var(--folio-on-secondary-container)] text-xs font-semibold hover:opacity-90"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => void store.refreshAll()}
            className="p-2 rounded-full text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)]"
            aria-label="Refresh calendar"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto folio-scroll px-4 pt-3 pb-24 space-y-4">
        {/* Monthly Calendar Card */}
        <div className="rounded-3xl bg-[var(--folio-surface-lowest)] border border-[var(--folio-outline-variant)] p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => store.setCalendarMonth(previousMonth(store.calendarMonth))}
              className="p-1.5 rounded-full hover:bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)]"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="font-editorial text-lg font-semibold text-[var(--folio-ink)]">
              {formatMonthYear(store.calendarMonth)}
            </h2>
            <button
              type="button"
              onClick={() => store.setCalendarMonth(nextMonth(store.calendarMonth))}
              className="p-1.5 rounded-full hover:bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)]"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {WEEKDAY_HEADERS.map((wd) => (
              <div key={wd} className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--folio-ink-subtle)] py-1">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, idx) => {
              if (!day) return <div key={`empty-${idx}`} className="h-11" />;
              const k = dayKey(day);
              const isSelected = isSameDay(day, store.selectedCalendarDay);
              const isToday = isSameDay(day, today);
              const hasDaily = (store.dailyNotesByDay.get(k)?.length ?? 0) > 0;
              const remCount = store.reminderNotesByDay.get(k)?.length ?? 0;

              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => store.setSelectedCalendarDay(day)}
                  className={`relative h-11 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-colors tabular-nums ${
                    isSelected
                      ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)] font-semibold shadow-xs'
                      : isToday
                      ? 'border border-[var(--folio-primary)] text-[var(--folio-primary)] font-semibold hover:bg-[var(--folio-surface-container)]'
                      : 'text-[var(--folio-ink)] hover:bg-[var(--folio-surface-container)]'
                  }`}
                >
                  <span className="text-xs leading-none">{day.day}</span>
                  {(hasDaily || remCount > 0) && (
                    <div className="flex items-center gap-0.5 h-2">
                      {hasDaily && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-[var(--folio-on-primary)]' : 'bg-[var(--folio-primary)]'
                          }`}
                        />
                      )}
                      {remCount > 0 && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-amber-200' : 'bg-[var(--folio-reminder-ink)]'
                          }`}
                        />
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3 pt-2.5 border-t border-[var(--folio-outline-variant)] flex items-center justify-center gap-4 text-[11px] text-[var(--folio-ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[var(--folio-primary)]" />
              Daily note
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[var(--folio-reminder-ink)]" />
              Reminder
            </span>
          </div>
        </div>

        {/* Selected Day Agenda */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-editorial text-lg font-semibold text-[var(--folio-ink)]">
              {formatDayFullHeading(store.selectedCalendarDay)}
            </h3>
            <button
              type="button"
              onClick={() => void store.openOrCreateDailyNote(store.selectedCalendarDay)}
              className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--folio-primary-container)] text-[var(--folio-on-primary-container)] text-xs font-semibold hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              New for {formatDayShortLabel(store.selectedCalendarDay)}
            </button>
          </div>

          {dayReminderNotes.length === 0 && dayDailyNotes.length === 0 && (
            <div className="p-6 rounded-2xl bg-[var(--folio-surface-lowest)] border border-dashed border-[var(--folio-outline)] text-center space-y-1.5">
              <CalendarIcon className="w-6 h-6 mx-auto text-[var(--folio-ink-subtle)]" />
              <p className="text-xs font-medium text-[var(--folio-ink-muted)]">
                No notes or reminders for this day yet.
              </p>
            </div>
          )}

          {dayReminderNotes.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--folio-reminder-ink)]">
                <Bell className="w-3.5 h-3.5" />
                Reminders ({dayReminderNotes.length})
              </div>
              <div className="space-y-2">
                {dayReminderNotes.map((note) => (
                  <button
                    key={`rem-${note.id}`}
                    type="button"
                    onClick={() => void store.openNote(note)}
                    className="w-full text-left p-3.5 rounded-2xl bg-[var(--folio-reminder-bg)]/55 border border-[var(--folio-reminder-ink)]/20 hover:border-[var(--folio-reminder-ink)]/50 transition-colors"
                  >
                    <div className="text-sm font-semibold text-[var(--folio-ink)]">{note.title}</div>
                    {note.previewSnippet && (
                      <p className="text-xs text-[var(--folio-ink-muted)] mt-1 line-clamp-2">{note.previewSnippet}</p>
                    )}
                  </button>
                ))}
              </div>
            </section>
          )}

          {dayDailyNotes.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--folio-primary)]">
                <FileText className="w-3.5 h-3.5" />
                Daily Notes ({dayDailyNotes.length})
              </div>
              <div className="space-y-2">
                {dayDailyNotes.map((note) => (
                  <button
                    key={`daily-${note.id}`}
                    type="button"
                    onClick={() => void store.openNote(note)}
                    className="w-full text-left p-3.5 rounded-2xl bg-[var(--folio-surface-lowest)] border border-[var(--folio-outline-variant)] hover:border-[var(--folio-primary)]/50 transition-colors"
                  >
                    <div className="text-sm font-semibold text-[var(--folio-ink)]">{note.title}</div>
                    {note.previewSnippet && (
                      <p className="text-xs text-[var(--folio-ink-muted)] mt-1 line-clamp-2">{note.previewSnippet}</p>
                    )}
                    {note.labels.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {note.labels.slice(0, 3).map((l) => (
                          <NoteLabelPill key={l} label={l} compact />
                        ))}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Today's Note FAB */}
      <button
        type="button"
        onClick={() => void store.openOrCreateDailyNote(today)}
        className="absolute bottom-4 right-4 inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-[var(--folio-primary)] text-[var(--folio-on-primary)] shadow-md hover:shadow-lg text-xs font-semibold transition-all"
      >
        <CalendarIcon className="w-4 h-4" />
        Today’s Note
      </button>
    </div>
  );
}
