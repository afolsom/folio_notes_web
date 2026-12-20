import { useEffect, useMemo, useState } from 'react';
import { Bell, Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  WEEKDAY_HEADERS,
  addDays,
  buildMonthGridCells,
  dayToMonth,
  formatDayMediumLabel,
  formatMonthYear,
  isSameDay,
  nextMonth,
  previousMonth,
  todayCalendarDay,
  type CalendarDay,
  type CalendarMonth,
} from '../daily/dailyNotesEngine';
import type { DatePickerDraft } from '../markdown/markdownDateEngine';
import { ModalShell } from './ModalShell';

export function MarkdownDatePickerDialog({
  open,
  draft,
  onClose,
  onApply,
}: {
  open: boolean;
  draft: DatePickerDraft | null;
  onClose: () => void;
  onApply: (day: CalendarDay, isReminder: boolean) => void;
}) {
  const today = useMemo(() => todayCalendarDay(), []);
  const [selectedDay, setSelectedDay] = useState<CalendarDay>(today);
  const [visibleMonth, setVisibleMonth] = useState<CalendarMonth>(() => dayToMonth(today));
  const [isReminder, setIsReminder] = useState(false);

  useEffect(() => {
    if (open && draft) {
      setSelectedDay(draft.initialDay);
      setVisibleMonth(dayToMonth(draft.initialDay));
      setIsReminder(draft.isReminder);
    }
  }, [open, draft]);

  const cells = useMemo(() => buildMonthGridCells(visibleMonth), [visibleMonth]);

  const quickSelect = (day: CalendarDay) => {
    setSelectedDay(day);
    setVisibleMonth(dayToMonth(day));
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={draft?.isEditingExisting ? 'Edit Date' : 'Insert Date'}
      subtitle={formatDayMediumLabel(selectedDay)}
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
              onApply(selectedDay, isReminder);
              onClose();
            }}
            className={`px-4 py-2 rounded-full text-sm font-semibold text-white transition-colors ${
              isReminder ? 'bg-[var(--folio-reminder-ink)]' : 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)]'
            }`}
          >
            {isReminder ? 'Insert Reminder' : 'Insert Date'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Quick chips */}
        <div className="flex flex-wrap gap-1.5">
          {[
            { label: 'Today', day: today },
            { label: 'Tomorrow', day: addDays(today, 1) },
            { label: 'Next week', day: addDays(today, 7) },
          ].map((item) => {
            const active = isSameDay(selectedDay, item.day);
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => quickSelect(item.day)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)] border-[var(--folio-primary)]'
                    : 'bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)] border-[var(--folio-outline)] hover:border-[var(--folio-primary)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Reminder Toggle */}
        <button
          type="button"
          onClick={() => setIsReminder((r) => !r)}
          className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border transition-colors ${
            isReminder
              ? 'bg-[var(--folio-reminder-bg)] border-[var(--folio-reminder-ink)]/35 text-[var(--folio-reminder-ink)]'
              : 'bg-[var(--folio-surface-container)] border-[var(--folio-outline)] text-[var(--folio-ink-muted)]'
          }`}
        >
          <span className="flex items-center gap-2 text-xs font-semibold">
            {isReminder ? <Bell className="w-4 h-4" /> : <CalendarIcon className="w-4 h-4" />}
            {isReminder ? 'Reminder (!@date — shows in Calendar)' : 'Regular date (@date)'}
          </span>
          <span
            className={`w-9 h-5 rounded-full p-0.5 transition-colors flex ${
              isReminder ? 'bg-[var(--folio-reminder-ink)] justify-end' : 'bg-[var(--folio-outline)] justify-start'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
          </span>
        </button>

        {/* Month header */}
        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            onClick={() => setVisibleMonth((m) => previousMonth(m))}
            className="p-1.5 rounded-full hover:bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)]"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-editorial text-base font-semibold text-[var(--folio-ink)]">
            {formatMonthYear(visibleMonth)}
          </span>
          <button
            type="button"
            onClick={() => setVisibleMonth((m) => nextMonth(m))}
            className="p-1.5 rounded-full hover:bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)]"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAY_HEADERS.map((wd) => (
            <div key={wd} className="text-[10px] font-semibold uppercase text-[var(--folio-ink-subtle)] py-1">
              {wd}
            </div>
          ))}
          {cells.map((day, idx) => {
            if (!day) return <div key={`e-${idx}`} />;
            const isSel = isSameDay(day, selectedDay);
            const isToday = isSameDay(day, today);
            return (
              <button
                key={`${day.year}-${day.month}-${day.day}`}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`h-9 rounded-xl text-xs font-medium tabular-nums transition-colors ${
                  isSel
                    ? isReminder
                      ? 'bg-[var(--folio-reminder-ink)] text-white font-semibold'
                      : 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)] font-semibold'
                    : isToday
                    ? 'border border-[var(--folio-primary)] text-[var(--folio-primary)] font-semibold hover:bg-[var(--folio-surface-container)]'
                    : 'text-[var(--folio-ink)] hover:bg-[var(--folio-surface-container)]'
                }`}
              >
                {day.day}
              </button>
            );
          })}
        </div>
      </div>
    </ModalShell>
  );
}
