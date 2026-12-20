import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Bell, Calendar as CalendarIcon, Check, Copy, Link2, Square } from 'lucide-react';
import type { NoteRef } from '../data/vaultModels';
import {
  CODE_LANGUAGES,
  codeLanguageFromTag,
  syntaxTokenColorVar,
  tokenizeCodeLine,
} from '../markdown/codeSyntaxHighlighter';
import { formatDisplayDate, isReminderToken, parseDateToken } from '../markdown/markdownDateEngine';
import { handleSmartEnter, toggleCheckboxAtLineStart } from '../markdown/markdownFormatEngine';
import { normalizeBrowserUrl, trimBareUrlEnd } from '../markdown/markdownLinkEngine';
import { normalizeWikiTitle } from '../markdown/wikiLinkEngine';
import { LatexEquationView } from './LatexEquationView';

interface ProseBlock {
  kind: 'code' | 'math' | 'divider' | 'text';
  start: number;
  end: number;
  text: string;
  lang?: string;
  codeBody?: string;
  latex?: string;
}

function parseProseBlocks(text: string): ProseBlock[] {
  const blocks: ProseBlock[] = [];
  if (!text) return blocks;

  const lines: Array<{ start: number; end: number; content: string }> = [];
  let pos = 0;
  while (pos <= text.length) {
    const nl = text.indexOf('\n', pos);
    const end = nl === -1 ? text.length : nl;
    lines.push({ start: pos, end, content: text.slice(pos, end) });
    if (nl === -1) break;
    pos = nl + 1;
  }

  let i = 0;
  let textStart = -1;
  let textEnd = -1;

  const flushText = () => {
    if (textStart !== -1) {
      blocks.push({ kind: 'text', start: textStart, end: textEnd, text: text.slice(textStart, textEnd) });
      textStart = -1;
      textEnd = -1;
    }
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.content.trim();

    // Fenced code block
    if (trimmed.startsWith('```')) {
      flushText();
      const lang = trimmed.slice(3).trim();
      const blockStart = line.start;
      let closeIdx = i + 1;
      while (closeIdx < lines.length && !lines[closeIdx].content.trim().startsWith('```')) {
        closeIdx++;
      }
      const hasClose = closeIdx < lines.length;
      const bodyStart = i + 1 < lines.length ? lines[i + 1].start : line.end;
      const bodyEnd = hasClose ? Math.max(bodyStart, lines[closeIdx].start - 1) : lines[lines.length - 1].end;
      const blockEnd = hasClose ? lines[closeIdx].end : lines[lines.length - 1].end;
      blocks.push({
        kind: 'code',
        start: blockStart,
        end: blockEnd,
        text: text.slice(blockStart, blockEnd),
        lang,
        codeBody: text.slice(bodyStart, bodyEnd),
      });
      i = hasClose ? closeIdx + 1 : lines.length;
      continue;
    }

    // Single-line display math $$ ... $$
    if (trimmed.startsWith('$$') && trimmed.endsWith('$$') && trimmed.length >= 4) {
      flushText();
      const first = line.content.indexOf('$$');
      const last = line.content.lastIndexOf('$$');
      blocks.push({
        kind: 'math',
        start: line.start,
        end: line.end,
        text: line.content,
        latex: line.content.slice(first + 2, last).trim(),
      });
      i++;
      continue;
    }

    // Multi-line display math
    if (trimmed === '$$') {
      let closeIdx = i + 1;
      while (closeIdx < lines.length && lines[closeIdx].content.trim() !== '$$') {
        closeIdx++;
      }
      if (closeIdx < lines.length) {
        flushText();
        const innerStart = lines[i + 1].start;
        const innerEnd = Math.max(innerStart, lines[closeIdx].start - 1);
        blocks.push({
          kind: 'math',
          start: line.start,
          end: lines[closeIdx].end,
          text: text.slice(line.start, lines[closeIdx].end),
          latex: text.slice(innerStart, innerEnd).trim(),
        });
        i = closeIdx + 1;
        continue;
      }
    }

    // Divider
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flushText();
      blocks.push({ kind: 'divider', start: line.start, end: line.end, text: line.content });
      i++;
      continue;
    }

    if (textStart === -1) textStart = line.start;
    textEnd = line.end;
    i++;
  }
  flushText();
  return blocks;
}

const INLINE_TOKEN_RE =
  /(\[\[[^\]\n]+\]\]|\[[^\]]+\]\((?:[^()\s]|\([^()\s]*\))+\)|(?<![\w@])!?@\d{4}-\d{2}-\d{2}(?![\w-])|https?:\/\/[^\s<>]+|www\.[^\s<>]+|\*\*\*[^*\n]+\*\*\*|\*\*[^*\n]+\*\*|(?<!\*)\*(?!\*)[^*\n]+(?<!\*)\*(?!\*)|~~[^~\n]+~~|`[^`\n]+`|(?<!\$)\$(?!\$)[^$\n]+(?<!\$)\$(?!\$))/g;

function renderInlineMarkdown(
  line: string,
  allNotesByNorm: Map<string, NoteRef>,
  callbacks: {
    onOpenWikiLink: (targetTitle: string) => void;
    onEditMath: (latex: string, rawMatch: string, matchStartInLine: number) => void;
    onEditDate: (rawToken: string, matchStartInLine: number) => void;
  },
  keyPrefix: string
): ReactNode[] {
  const parts: ReactNode[] = [];
  let lastIdx = 0;
  let k = 0;
  INLINE_TOKEN_RE.lastIndex = 0;

  let m: RegExpExecArray | null;
  while ((m = INLINE_TOKEN_RE.exec(line)) !== null) {
    const start = m.index;
    const raw = m[0];
    if (start > lastIdx) {
      parts.push(line.slice(lastIdx, start));
    }

    if (raw.startsWith('[[') && raw.endsWith(']]')) {
      const inner = raw.slice(2, -2);
      const pipeIdx = inner.indexOf('|');
      const target = (pipeIdx >= 0 ? inner.slice(0, pipeIdx) : inner).trim();
      const label = (pipeIdx >= 0 ? inner.slice(pipeIdx + 1) : inner).trim();
      const resolved = allNotesByNorm.has(normalizeWikiTitle(target));
      parts.push(
        <button
          key={`${keyPrefix}-wl-${k++}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            callbacks.onOpenWikiLink(target);
          }}
          className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-md text-[0.92em] font-medium align-baseline transition-opacity hover:opacity-80 ${
            resolved
              ? 'bg-[var(--folio-wikilink-bg)] text-[var(--folio-link-ink)]'
              : 'bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)] border border-dashed border-[var(--folio-outline)]'
          }`}
        >
          <Link2 className="w-3 h-3 opacity-75 shrink-0" />
          <span>{label || target}</span>
        </button>
      );
    } else if (raw.startsWith('[') && raw.includes('](') && raw.endsWith(')')) {
      const sep = raw.indexOf('](');
      const label = raw.slice(1, sep);
      const hrefRaw = raw.slice(sep + 2, -1);
      const href = normalizeBrowserUrl(hrefRaw);
      if (href) {
        parts.push(
          <a
            key={`${keyPrefix}-a-${k++}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-[var(--folio-link-ink)] underline decoration-[var(--folio-link-ink)]/45 underline-offset-2 hover:decoration-[var(--folio-link-ink)]"
          >
            {label || hrefRaw}
          </a>
        );
      } else {
        parts.push(raw);
      }
    } else if ((raw.startsWith('@') || raw.startsWith('!@')) && parseDateToken(raw)) {
      const day = parseDateToken(raw)!;
      const isRem = isReminderToken(raw);
      parts.push(
        <button
          key={`${keyPrefix}-dt-${k++}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            callbacks.onEditDate(raw, start);
          }}
          className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md text-[0.88em] font-medium align-baseline tabular-nums transition-opacity hover:opacity-80 ${
            isRem
              ? 'bg-[var(--folio-reminder-bg)] text-[var(--folio-reminder-ink)]'
              : 'bg-[var(--folio-secondary-container)]/75 text-[var(--folio-on-secondary-container)]'
          }`}
        >
          {isRem ? <Bell className="w-3 h-3 shrink-0" /> : <CalendarIcon className="w-3 h-3 shrink-0" />}
          <span>{formatDisplayDate(day)}</span>
        </button>
      );
    } else if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('www.')) {
      const trimmedEnd = trimBareUrlEnd(raw, 0, raw.length);
      const trimmed = raw.slice(0, trimmedEnd);
      const trailing = raw.slice(trimmedEnd);
      const href = normalizeBrowserUrl(trimmed);
      if (href) {
        parts.push(
          <a
            key={`${keyPrefix}-url-${k++}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-[var(--folio-link-ink)] underline decoration-[var(--folio-link-ink)]/45 underline-offset-2 hover:decoration-[var(--folio-link-ink)] break-all"
          >
            {trimmed}
          </a>
        );
        if (trailing) parts.push(trailing);
      } else {
        parts.push(raw);
      }
    } else if (raw.startsWith('***') && raw.endsWith('***')) {
      parts.push(
        <strong key={`${keyPrefix}-bi-${k++}`} className="font-semibold italic">
          {raw.slice(3, -3)}
        </strong>
      );
    } else if (raw.startsWith('**') && raw.endsWith('**')) {
      parts.push(
        <strong key={`${keyPrefix}-b-${k++}`} className="font-semibold text-[var(--folio-ink)]">
          {raw.slice(2, -2)}
        </strong>
      );
    } else if (raw.startsWith('*') && raw.endsWith('*')) {
      parts.push(
        <em key={`${keyPrefix}-i-${k++}`} className="italic">
          {raw.slice(1, -1)}
        </em>
      );
    } else if (raw.startsWith('~~') && raw.endsWith('~~')) {
      parts.push(
        <s key={`${keyPrefix}-s-${k++}`} className="line-through text-[var(--folio-ink-muted)]">
          {raw.slice(2, -2)}
        </s>
      );
    } else if (raw.startsWith('`') && raw.endsWith('`')) {
      parts.push(
        <code
          key={`${keyPrefix}-c-${k++}`}
          className="px-1.5 py-0.5 rounded-md bg-[var(--folio-code-bg)] text-[var(--folio-code-ink)] font-mono-code text-[0.86em]"
        >
          {raw.slice(1, -1)}
        </code>
      );
    } else if (raw.startsWith('$') && raw.endsWith('$')) {
      const latex = raw.slice(1, -1);
      parts.push(
        <button
          key={`${keyPrefix}-m-${k++}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            callbacks.onEditMath(latex, raw, start);
          }}
          className="inline-flex items-center px-1 py-0.2 rounded-md bg-[var(--folio-math-bg)] hover:ring-1 hover:ring-[var(--folio-primary)]/40 align-baseline"
          title="Click to edit equation"
        >
          <LatexEquationView latex={latex} size="sm" />
        </button>
      );
    } else {
      parts.push(raw);
    }

    lastIdx = start + raw.length;
  }

  if (lastIdx < line.length) {
    parts.push(line.slice(lastIdx));
  }
  return parts;
}

function autoResizeTextarea(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.max(el.scrollHeight, 32)}px`;
}

export function ProseMarkdownBlock({
  text,
  isSourceMode,
  allNotes,
  placeholder,
  isFirstSegment,
  selectionRange,
  onChange,
  onSelectionChange,
  onUndoShortcut,
  onRedoShortcut,
  onOpenWikiLink,
  onOpenMathAtRange,
  onOpenDateAtRange,
}: {
  text: string;
  isSourceMode: boolean;
  allNotes: NoteRef[];
  placeholder?: string;
  isFirstSegment?: boolean;
  selectionRange?: { start: number; end: number; nonce: number } | null;
  onChange: (nextText: string, selStart: number, selEnd: number) => void;
  onSelectionChange: (selStart: number, selEnd: number) => void;
  onUndoShortcut: () => void;
  onRedoShortcut: () => void;
  onOpenWikiLink: (targetTitle: string) => void;
  onOpenMathAtRange: (rangeStart: number, rangeEnd: number, latex: string, isBlock: boolean) => void;
  onOpenDateAtRange: (rangeStart: number, rangeEnd: number, rawToken: string) => void;
}) {
  const [editingRange, setEditingRange] = useState<{ start: number; end: number } | null>(null);
  const [copiedBlockStart, setCopiedBlockStart] = useState<number | null>(null);
  const [langMenuStart, setLangMenuStart] = useState<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const lastNonceRef = useRef<number>(-1);
  const pendingFocusCaretRef = useRef<{ start: number; end: number } | null>(null);

  const allNotesByNorm = useMemo(() => {
    const map = new Map<string, NoteRef>();
    for (const n of allNotes) map.set(normalizeWikiTitle(n.title), n);
    return map;
  }, [allNotes]);

  const blocks = useMemo(() => parseProseBlocks(text), [text]);

  // Clean up copy feedback timer on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Close code language menu on outside click or Escape
  useEffect(() => {
    if (langMenuStart === null) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-folio-lang-menu]')) {
        setLangMenuStart(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLangMenuStart(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [langMenuStart]);

  // Keep focus & caret when transitioning from empty textarea to rendered block textarea
  useEffect(() => {
    if (!pendingFocusCaretRef.current || !editingRange || isSourceMode || !text) return;
    const caret = pendingFocusCaretRef.current;
    pendingFocusCaretRef.current = null;
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      const relS = Math.max(0, Math.min(caret.start - editingRange.start, el.value.length));
      const relE = Math.max(relS, Math.min(caret.end - editingRange.start, el.value.length));
      el.focus();
      el.setSelectionRange(relS, relE);
      autoResizeTextarea(el);
    });
  }, [editingRange, isSourceMode, text]);

  // Apply external selection restore (e.g. after toolbar click)
  useEffect(() => {
    if (!selectionRange || selectionRange.nonce === lastNonceRef.current) return;
    lastNonceRef.current = selectionRange.nonce;
    const clampedStart = Math.max(0, Math.min(selectionRange.start, text.length));
    const clampedEnd = Math.max(clampedStart, Math.min(selectionRange.end, text.length));

    if (isSourceMode || !text) {
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          textareaRef.current.setSelectionRange(clampedStart, clampedEnd);
          autoResizeTextarea(textareaRef.current);
        }
      });
      return;
    }

    if (editingRange) {
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          const relS = Math.max(0, Math.min(clampedStart - editingRange.start, textareaRef.current.value.length));
          const relE = Math.max(relS, Math.min(clampedEnd - editingRange.start, textareaRef.current.value.length));
          textareaRef.current.focus();
          textareaRef.current.setSelectionRange(relS, relE);
          autoResizeTextarea(textareaRef.current);
        }
      });
    }
  }, [selectionRange, isSourceMode, editingRange, text]);

  useEffect(() => {
    autoResizeTextarea(textareaRef.current);
  }, [text, isSourceMode, editingRange]);

  const handleBlockBlur = (e: React.FocusEvent<HTMLTextAreaElement>) => {
    const next = e.relatedTarget as HTMLElement | null;
    if (next && (next.closest('[data-folio-toolbar]') || next.closest('[role="dialog"]'))) {
      return;
    }
    setEditingRange(null);
  };

  const handleTextareaKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>,
    offsetBase: number,
    fullValueSlice: string,
    sliceEnd: number
  ) => {
    const target = e.currentTarget;
    const s = target.selectionStart ?? 0;
    const end = target.selectionEnd ?? 0;

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) onRedoShortcut();
      else onUndoShortcut();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      onRedoShortcut();
      return;
    }
    if (e.key === 'Escape' && !isSourceMode) {
      setEditingRange(null);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const lineStart = fullValueSlice.lastIndexOf('\n', Math.max(0, s - 1)) + 1;
      if (e.shiftKey) {
        if (fullValueSlice.slice(lineStart, lineStart + 2) === '  ') {
          const nextSlice = fullValueSlice.slice(0, lineStart) + fullValueSlice.slice(lineStart + 2);
          const nextFull = text.slice(0, offsetBase) + nextSlice + text.slice(sliceEnd);
          const ns = Math.max(lineStart, s - 2);
          const ne = Math.max(lineStart, end - 2);
          onChange(nextFull, offsetBase + ns, offsetBase + ne);
          if (!isSourceMode) setEditingRange({ start: offsetBase, end: offsetBase + nextSlice.length });
        }
      } else {
        const nextSlice = fullValueSlice.slice(0, lineStart) + '  ' + fullValueSlice.slice(lineStart);
        const nextFull = text.slice(0, offsetBase) + nextSlice + text.slice(sliceEnd);
        onChange(nextFull, offsetBase + s + 2, offsetBase + end + 2);
        if (!isSourceMode) setEditingRange({ start: offsetBase, end: offsetBase + nextSlice.length });
      }
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      const smart = handleSmartEnter(fullValueSlice, s, end);
      if (smart) {
        e.preventDefault();
        const nextFull = text.slice(0, offsetBase) + smart.text + text.slice(sliceEnd);
        onChange(nextFull, offsetBase + smart.selStart, offsetBase + smart.selEnd);
        if (!isSourceMode) setEditingRange({ start: offsetBase, end: offsetBase + smart.text.length });
      }
    }
  };

  if (isSourceMode) {
    return (
      <textarea
        ref={textareaRef}
        value={text}
        placeholder={placeholder ?? 'Write Markdown…'}
        onChange={(e) => {
          autoResizeTextarea(e.currentTarget);
          onChange(
            e.target.value,
            e.target.selectionStart ?? e.target.value.length,
            e.target.selectionEnd ?? e.target.value.length
          );
        }}
        onSelect={(e) => {
          onSelectionChange(e.currentTarget.selectionStart ?? 0, e.currentTarget.selectionEnd ?? 0);
        }}
        onKeyDown={(e) => handleTextareaKeyDown(e, 0, text, text.length)}
        className="w-full min-h-[260px] bg-transparent text-[13.5px] leading-[1.68] font-mono-code text-[var(--folio-ink)] placeholder:text-[var(--folio-ink-subtle)] focus:outline-none resize-none overflow-hidden"
      />
    );
  }

  // Empty prose segment — render clean directly editable textarea
  if (!text) {
    return (
      <textarea
        ref={textareaRef}
        rows={isFirstSegment ? 4 : 1}
        value=""
        placeholder={placeholder ?? (isFirstSegment ? 'Start writing…' : 'Continue writing…')}
        onChange={(e) => {
          const nextVal = e.target.value;
          const s = e.target.selectionStart ?? nextVal.length;
          const end = e.target.selectionEnd ?? nextVal.length;
          autoResizeTextarea(e.currentTarget);
          if (nextVal) {
            // Preserve focus & cursor position when transitioning from empty placeholder to block editor
            pendingFocusCaretRef.current = { start: s, end };
            setEditingRange({ start: 0, end: nextVal.length });
          }
          onChange(nextVal, s, end);
        }}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
            e.preventDefault();
            if (e.shiftKey) onRedoShortcut();
            else onUndoShortcut();
            return;
          }
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
            e.preventDefault();
            onRedoShortcut();
          }
        }}
        onFocus={(e) => {
          onSelectionChange(e.currentTarget.selectionStart ?? 0, e.currentTarget.selectionEnd ?? 0);
        }}
        className="w-full bg-transparent text-[15.5px] leading-[1.68] text-[var(--folio-ink)] placeholder:text-[var(--folio-ink-subtle)] focus:outline-none resize-none overflow-hidden py-1"
      />
    );
  }

  const startEditingBlock = (start: number, end: number, cursorOffset?: number) => {
    setEditingRange({ start, end });
    const targetCursor = cursorOffset ?? end;
    onSelectionChange(targetCursor, targetCursor);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        const rel = Math.max(0, Math.min(targetCursor - start, textareaRef.current.value.length));
        textareaRef.current.setSelectionRange(rel, rel);
        autoResizeTextarea(textareaRef.current);
      }
    });
  };

  return (
    <div className="space-y-2.5">
      {blocks.map((block, bIdx) => {
        const isEditingThis = editingRange && editingRange.start === block.start;

        if (block.kind === 'divider') {
          return (
            <button
              key={`div-${block.start}`}
              type="button"
              onClick={() => startEditingBlock(block.start, block.end)}
              className="w-full py-3 group focus:outline-none"
              title="Click to edit divider"
            >
              <hr className="border-t border-[var(--folio-outline)] group-hover:border-[var(--folio-primary)] transition-colors" />
            </button>
          );
        }

        if (block.kind === 'math') {
          return (
            <button
              key={`math-${block.start}`}
              type="button"
              onClick={() => onOpenMathAtRange(block.start, block.end, block.latex ?? '', true)}
              className="w-full my-2 px-4 py-4 rounded-2xl bg-[var(--folio-math-bg)] border border-[var(--folio-primary)]/18 hover:border-[var(--folio-primary)]/50 transition-colors flex items-center justify-center overflow-x-auto folio-scroll"
              title="Click to edit equation"
            >
              <LatexEquationView latex={block.latex ?? ''} size="md" />
            </button>
          );
        }

        if (block.kind === 'code') {
          const meta = codeLanguageFromTag(block.lang);
          const codeBody = block.codeBody ?? '';
          const codeLines = codeBody.split('\n');

          if (isEditingThis) {
            const slice = text.slice(block.start, block.end);
            return (
              <div
                key={`code-edit-${block.start}`}
                className="rounded-2xl border border-[var(--folio-primary)] bg-[var(--folio-code-bg)] p-3"
              >
                <textarea
                  ref={textareaRef}
                  value={slice}
                  autoFocus
                  onChange={(e) => {
                    autoResizeTextarea(e.currentTarget);
                    const nextSlice = e.target.value;
                    const nextFull = text.slice(0, block.start) + nextSlice + text.slice(block.end);
                    setEditingRange({ start: block.start, end: block.start + nextSlice.length });
                    onChange(
                      nextFull,
                      block.start + (e.target.selectionStart ?? nextSlice.length),
                      block.start + (e.target.selectionEnd ?? nextSlice.length)
                    );
                  }}
                  onSelect={(e) => {
                    onSelectionChange(
                      block.start + (e.currentTarget.selectionStart ?? 0),
                      block.start + (e.currentTarget.selectionEnd ?? 0)
                    );
                  }}
                  onBlur={handleBlockBlur}
                  onKeyDown={(e) => handleTextareaKeyDown(e, block.start, slice, block.end)}
                  className="w-full bg-transparent font-mono-code text-[12.5px] leading-[1.6] text-[var(--folio-code-ink)] focus:outline-none resize-none overflow-hidden"
                />
              </div>
            );
          }

          return (
            <div
              key={`code-${block.start}`}
              className="rounded-2xl border border-[var(--folio-outline)] bg-[var(--folio-code-bg)] overflow-hidden"
            >
              <div
                data-folio-lang-menu
                className="relative flex items-center justify-between px-3 py-1.5 bg-[var(--folio-code-header)] border-b border-[var(--folio-outline-variant)]"
              >
                <button
                  type="button"
                  onClick={() => setLangMenuStart(langMenuStart === block.start ? null : block.start)}
                  className="px-2 py-0.5 rounded-md font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[var(--folio-primary)] hover:bg-[var(--folio-surface-container)] transition-colors"
                >
                  {meta.displayName}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(codeBody);
                    setCopiedBlockStart(block.start);
                    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
                    copyTimerRef.current = window.setTimeout(() => setCopiedBlockStart(null), 1600);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)]"
                >
                  {copiedBlockStart === block.start ? (
                    <>
                      <Check className="w-3 h-3 text-[var(--folio-primary)]" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" /> Copy
                    </>
                  )}
                </button>
                {langMenuStart === block.start && (
                  <div className="absolute left-2 top-full mt-1 z-20 flex flex-wrap gap-1 p-2 rounded-xl bg-[var(--folio-surface-lowest)] border border-[var(--folio-outline)] shadow-md max-w-[280px]">
                    {CODE_LANGUAGES.map((l) => (
                      <button
                        key={l.id || 'plain'}
                        type="button"
                        onClick={() => {
                          const nl = text.indexOf('\n', block.start);
                          const openEnd = nl === -1 ? block.end : nl;
                          const nextFull = text.slice(0, block.start) + '```' + l.id + text.slice(openEnd);
                          onChange(nextFull, block.start, block.start);
                          setLangMenuStart(null);
                        }}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-mono-code font-semibold ${
                          meta.id === l.id
                            ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)]'
                            : 'bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
                        }`}
                      >
                        {l.displayName}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div
                onClick={() => startEditingBlock(block.start, block.end)}
                className="p-3 overflow-x-auto folio-scroll cursor-text"
              >
                <pre className="font-mono-code text-[12.5px] leading-[1.6] m-0">
                  {codeLines.map((line, lIdx) => {
                    const tokens = tokenizeCodeLine(line, meta.id);
                    return (
                      <div key={lIdx} className="min-h-[1.6em]">
                        {tokens.length === 0
                          ? ' '
                          : tokens.map((tok, tIdx) => (
                              <span key={tIdx} style={{ color: syntaxTokenColorVar(tok.kind) }}>
                                {line.slice(tok.start, tok.end)}
                              </span>
                            ))}
                      </div>
                    );
                  })}
                </pre>
              </div>
            </div>
          );
        }

        // Prose text block
        if (isEditingThis) {
          const slice = text.slice(block.start, block.end);
          return (
            <textarea
              key={`edit-${block.start}`}
              ref={textareaRef}
              value={slice}
              autoFocus
              onChange={(e) => {
                autoResizeTextarea(e.currentTarget);
                const nextSlice = e.target.value;
                const nextFull = text.slice(0, block.start) + nextSlice + text.slice(block.end);
                setEditingRange({ start: block.start, end: block.start + nextSlice.length });
                onChange(
                  nextFull,
                  block.start + (e.target.selectionStart ?? nextSlice.length),
                  block.start + (e.target.selectionEnd ?? nextSlice.length)
                );
              }}
              onSelect={(e) => {
                onSelectionChange(
                  block.start + (e.currentTarget.selectionStart ?? 0),
                  block.start + (e.currentTarget.selectionEnd ?? 0)
                );
              }}
              onBlur={handleBlockBlur}
              onKeyDown={(e) => handleTextareaKeyDown(e, block.start, slice, block.end)}
              className="w-full bg-transparent text-[15.5px] leading-[1.68] text-[var(--folio-ink)] focus:outline-none resize-none overflow-hidden rounded-lg"
            />
          );
        }

        // Rich rendered view of prose block lines
        const rawLines = block.text.split('\n');
        let runningOffset = block.start;
        return (
          <div key={`prose-${block.start}-${bIdx}`} className="space-y-1.5">
            {rawLines.map((line, lIdx) => {
              const lineStart = runningOffset;
              runningOffset += line.length + 1;
              const inlineCbs = {
                onOpenWikiLink,
                onEditMath: (latex: string, rawMatch: string, matchStartInLine: number) =>
                  onOpenMathAtRange(lineStart + matchStartInLine, lineStart + matchStartInLine + rawMatch.length, latex, false),
                onEditDate: (rawToken: string, matchStartInLine: number) =>
                  onOpenDateAtRange(lineStart + matchStartInLine, lineStart + matchStartInLine + rawToken.length, rawToken),
              };

              if (!line.trim()) {
                return (
                  <div
                    key={lIdx}
                    onClick={() => startEditingBlock(block.start, block.end, lineStart)}
                    className="h-3 cursor-text"
                  />
                );
              }

              const hMatch = /^(#{1,3})\s+(.*)$/.exec(line);
              if (hMatch) {
                const lvl = hMatch[1].length;
                const headingClasses =
                  lvl === 1
                    ? 'font-editorial text-[24px] font-semibold tracking-tight text-[var(--folio-ink)] pt-2 pb-0.5'
                    : lvl === 2
                    ? 'font-editorial text-[20px] font-semibold tracking-tight text-[var(--folio-ink)] pt-1.5 pb-0.5'
                    : 'font-editorial text-[17px] font-semibold text-[var(--folio-ink)] pt-1';
                return (
                  <div
                    key={lIdx}
                    onClick={() => startEditingBlock(block.start, block.end, lineStart + line.length)}
                    className={`${headingClasses} cursor-text`}
                  >
                    {renderInlineMarkdown(hMatch[2], allNotesByNorm, inlineCbs, `${bIdx}-${lIdx}`)}
                  </div>
                );
              }

              const chkMatch = /^(\s*)[-*+]\s+\[([ xX])\]\s+(.*)$/.exec(line);
              if (chkMatch) {
                const indentPx = Math.min(chkMatch[1].length * 10, 60);
                const checked = chkMatch[2].toLowerCase() === 'x';
                return (
                  <div
                    key={lIdx}
                    style={{ paddingLeft: `${indentPx}px` }}
                    className="flex items-start gap-2.5 text-[15.5px] leading-[1.6]"
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const toggled = toggleCheckboxAtLineStart(text, lineStart);
                        onChange(toggled, lineStart, lineStart);
                      }}
                      className={`mt-1 shrink-0 rounded-md transition-colors ${
                        checked ? 'text-[var(--folio-primary)]' : 'text-[var(--folio-ink-subtle)] hover:text-[var(--folio-primary)]'
                      }`}
                      aria-label={checked ? 'Uncheck task' : 'Check task'}
                    >
                      {checked ? (
                        <span className="w-[18px] h-[18px] rounded-md bg-[var(--folio-primary)] text-[var(--folio-on-primary)] flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      ) : (
                        <Square className="w-[18px] h-[18px]" />
                      )}
                    </button>
                    <div
                      onClick={() => startEditingBlock(block.start, block.end, lineStart + line.length)}
                      className={`flex-1 min-w-0 cursor-text ${
                        checked ? 'line-through text-[var(--folio-ink-muted)]' : 'text-[var(--folio-ink)]'
                      }`}
                    >
                      {renderInlineMarkdown(chkMatch[3], allNotesByNorm, inlineCbs, `${bIdx}-${lIdx}`)}
                    </div>
                  </div>
                );
              }

              const bulMatch = /^(\s*)[-*+]\s+(.*)$/.exec(line);
              if (bulMatch) {
                const indentPx = Math.min(bulMatch[1].length * 10, 60);
                return (
                  <div
                    key={lIdx}
                    style={{ paddingLeft: `${indentPx}px` }}
                    onClick={() => startEditingBlock(block.start, block.end, lineStart + line.length)}
                    className="flex items-start gap-2.5 text-[15.5px] leading-[1.65] text-[var(--folio-ink)] cursor-text"
                  >
                    <span className="mt-[0.65em] w-1.5 h-1.5 rounded-full bg-[var(--folio-primary)] shrink-0" />
                    <span className="flex-1 min-w-0">
                      {renderInlineMarkdown(bulMatch[2], allNotesByNorm, inlineCbs, `${bIdx}-${lIdx}`)}
                    </span>
                  </div>
                );
              }

              const numMatch = /^(\s*)(\d+)\.\s+(.*)$/.exec(line);
              if (numMatch) {
                const indentPx = Math.min(numMatch[1].length * 10, 60);
                return (
                  <div
                    key={lIdx}
                    style={{ paddingLeft: `${indentPx}px` }}
                    onClick={() => startEditingBlock(block.start, block.end, lineStart + line.length)}
                    className="flex items-start gap-2 text-[15.5px] leading-[1.65] text-[var(--folio-ink)] cursor-text"
                  >
                    <span className="font-mono-code tabular-nums text-[0.88em] font-semibold text-[var(--folio-primary)] mt-[0.12em] shrink-0 min-w-[1.25em]">
                      {numMatch[2]}.
                    </span>
                    <span className="flex-1 min-w-0">
                      {renderInlineMarkdown(numMatch[3], allNotesByNorm, inlineCbs, `${bIdx}-${lIdx}`)}
                    </span>
                  </div>
                );
              }

              const quoteMatch = /^(\s*)>\s?(.*)$/.exec(line);
              if (quoteMatch) {
                return (
                  <div
                    key={lIdx}
                    onClick={() => startEditingBlock(block.start, block.end, lineStart + line.length)}
                    className="pl-4 py-0.5 border-l-[3px] border-[var(--folio-primary)]/45 text-[15.5px] leading-[1.65] italic text-[var(--folio-ink-muted)] cursor-text"
                  >
                    {renderInlineMarkdown(quoteMatch[2], allNotesByNorm, inlineCbs, `${bIdx}-${lIdx}`)}
                  </div>
                );
              }

              return (
                <p
                  key={lIdx}
                  onClick={() => startEditingBlock(block.start, block.end, lineStart + line.length)}
                  className="text-[15.5px] leading-[1.68] text-[var(--folio-ink)] cursor-text m-0 whitespace-pre-wrap break-words"
                >
                  {renderInlineMarkdown(line, allNotesByNorm, inlineCbs, `${bIdx}-${lIdx}`)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
