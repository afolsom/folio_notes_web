import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Delete, Trash2, Undo2 } from 'lucide-react';
import {
  MATH_CALCULUS,
  MATH_CATEGORIES,
  MATH_FORMULA_PRESETS,
  MATH_FUNCTIONS,
  MATH_GREEK,
  MATH_MATRICES,
  MATH_OPERATORS,
  MATH_QUICK_KEYS,
  MATH_STRUCTURES,
  insertMathItem,
  insertMathRaw,
  jumpToNextMathSlot,
  smartMathBackspace,
  type MathCategory,
  type MathPaletteItem,
} from '../markdown/mathSymbolCatalog';
import { LatexEquationView } from './LatexEquationView';
import { ModalShell } from './ModalShell';

export function VisualMathEditorSheet({
  open,
  initialLatex,
  initialIsBlock,
  isEditingExisting,
  onClose,
  onApply,
}: {
  open: boolean;
  initialLatex: string;
  initialIsBlock: boolean;
  isEditingExisting: boolean;
  onClose: () => void;
  onApply: (latex: string, isBlock: boolean) => void;
}) {
  const [latex, setLatex] = useState(initialLatex);
  const [selStart, setSelStart] = useState(initialLatex.length);
  const [selEnd, setSelEnd] = useState(initialLatex.length);
  const [isBlock, setIsBlock] = useState(initialIsBlock);
  const [category, setCategory] = useState<MathCategory>('STRUCTURES');
  const [history, setHistory] = useState<string[]>([]);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (open) {
      setLatex(initialLatex);
      setSelStart(initialLatex.length);
      setSelEnd(initialLatex.length);
      setIsBlock(initialIsBlock);
      setHistory([]);
    }
  }, [open, initialLatex, initialIsBlock]);

  const applyEdit = (next: { text: string; selStart: number; selEnd: number }) => {
    setHistory((h) => [...h.slice(-30), latex]);
    setLatex(next.text);
    setSelStart(next.selStart);
    setSelEnd(next.selEnd);
    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.setSelectionRange(next.selStart, next.selEnd);
      }
    });
  };

  const handleUndo = () => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      setLatex(prev);
      setSelStart(prev.length);
      setSelEnd(prev.length);
      return h.slice(0, -1);
    });
  };

  const handlePaletteInsert = (item: MathPaletteItem) => {
    applyEdit(insertMathItem(latex, selStart, selEnd, item));
  };

  const handleQuickKey = (raw: string) => {
    applyEdit(insertMathRaw(latex, selStart, selEnd, raw));
  };

  const handleNextSlot = () => {
    const pos = jumpToNextMathSlot(latex, selEnd);
    setSelStart(pos.selStart);
    setSelEnd(pos.selEnd);
    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.setSelectionRange(pos.selStart, pos.selEnd);
      }
    });
  };

  const handleBackspace = () => {
    applyEdit(smartMathBackspace(latex, selStart, selEnd));
  };

  const itemsForCategory =
    category === 'STRUCTURES'
      ? MATH_STRUCTURES
      : category === 'CALCULUS'
      ? MATH_CALCULUS
      : category === 'MATRICES'
      ? MATH_MATRICES
      : category === 'GREEK'
      ? MATH_GREEK
      : category === 'OPERATORS'
      ? MATH_OPERATORS
      : MATH_FUNCTIONS;

  const isCompactGrid = category === 'GREEK' || category === 'OPERATORS';

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={isEditingExisting ? 'Edit Equation' : 'Equation Builder'}
      maxWidthClass="max-w-xl"
      footer={
        <>
          <div className="mr-auto flex items-center gap-1 p-0.5 rounded-full bg-[var(--folio-surface-container)] border border-[var(--folio-outline)]">
            <button
              type="button"
              onClick={() => setIsBlock(false)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                !isBlock ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)]' : 'text-[var(--folio-ink-muted)]'
              }`}
            >
              Inline $…$
            </button>
            <button
              type="button"
              onClick={() => setIsBlock(true)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                isBlock ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)]' : 'text-[var(--folio-ink-muted)]'
              }`}
            >
              Display $$…$$
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full text-sm font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!latex.trim()}
            onClick={() => {
              onApply(latex, isBlock);
              onClose();
            }}
            className="px-4 py-2 rounded-full bg-[var(--folio-primary)] text-[var(--folio-on-primary)] text-sm font-semibold disabled:opacity-40"
          >
            {isEditingExisting ? 'Update' : 'Insert'}
          </button>
        </>
      }
    >
      <div className="space-y-3.5">
        {/* Live 2D Preview */}
        <div className="min-h-[82px] px-4 py-4 rounded-2xl bg-[var(--folio-math-bg)] border border-[var(--folio-primary)]/20 flex items-center justify-center overflow-x-auto folio-scroll">
          <LatexEquationView latex={latex} size="lg" />
        </div>

        {/* LaTeX Source Strip + Controls */}
        <div className="space-y-1.5">
          <textarea
            ref={inputRef}
            rows={2}
            value={latex}
            onChange={(e) => {
              setLatex(e.target.value);
              setSelStart(e.target.selectionStart ?? e.target.value.length);
              setSelEnd(e.target.selectionEnd ?? e.target.value.length);
            }}
            onSelect={(e) => {
              const target = e.currentTarget;
              setSelStart(target.selectionStart ?? 0);
              setSelEnd(target.selectionEnd ?? 0);
            }}
            placeholder="\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}"
            className="w-full px-3 py-2 rounded-xl bg-[var(--folio-surface-container)] border border-[var(--folio-outline)] text-xs font-mono-code text-[var(--folio-math-command)] resize-none"
          />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleNextSlot}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--folio-primary-container)] text-[var(--folio-on-primary-container)] text-xs font-semibold"
              >
                Next slot <ArrowRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0}
                className="p-1.5 rounded-lg bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)] disabled:opacity-35"
                title="Undo"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleBackspace}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)] text-xs font-medium hover:text-[var(--folio-ink)]"
              >
                <Delete className="w-3.5 h-3.5" /> Backspace
              </button>
              <button
                type="button"
                onClick={() => applyEdit({ text: '', selStart: 0, selEnd: 0 })}
                className="p-1.5 rounded-lg bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)] hover:text-[var(--folio-error)]"
                title="Clear"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Quick variable/digit keys */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {MATH_QUICK_KEYS.map(([label, raw]) => (
            <button
              key={label}
              type="button"
              onClick={() => handleQuickKey(raw)}
              className="min-w-[34px] h-8 px-2 rounded-lg bg-[var(--folio-surface-container)] border border-[var(--folio-outline)] font-editorial text-sm text-[var(--folio-ink)] hover:border-[var(--folio-primary)] shrink-0"
            >
              {label}
            </button>
          ))}
        </div>

        {/* Category Tabs */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {MATH_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                category === cat.id
                  ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)]'
                  : 'bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Palette Grid */}
        <div
          className={
            isCompactGrid
              ? 'grid grid-cols-6 sm:grid-cols-8 gap-1.5 max-h-52 overflow-y-auto folio-scroll pr-1'
              : 'grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-52 overflow-y-auto folio-scroll pr-1'
          }
        >
          {itemsForCategory.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handlePaletteInsert(item)}
              className={`flex flex-col items-center justify-center rounded-xl bg-[var(--folio-surface-container)]/75 border border-[var(--folio-outline-variant)] hover:border-[var(--folio-primary)] hover:bg-[var(--folio-math-bg)] transition-colors ${
                isCompactGrid ? 'h-10 px-1' : 'p-2.5 min-h-[64px]'
              }`}
              title={item.label}
            >
              {item.displayGlyph ? (
                <span className="font-editorial text-base text-[var(--folio-math-ink)]">{item.displayGlyph}</span>
              ) : (
                <LatexEquationView latex={item.previewLatex} size="xs" />
              )}
              {!isCompactGrid && (
                <span className="text-[10px] text-[var(--folio-ink-muted)] mt-1 truncate max-w-full">
                  {item.label}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Ready-to-use Formula Presets */}
        <div className="pt-2 border-t border-[var(--folio-outline-variant)]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--folio-ink-subtle)] mb-2">
            Formula Presets
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {MATH_FORMULA_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  applyEdit({ text: preset.latex, selStart: preset.latex.length, selEnd: preset.latex.length });
                  setIsBlock(true);
                }}
                className="shrink-0 flex flex-col items-start gap-1 px-3 py-2 rounded-xl bg-[var(--folio-surface-container)] border border-[var(--folio-outline)] hover:border-[var(--folio-primary)] text-left"
              >
                <span className="text-[11px] font-semibold text-[var(--folio-ink)]">{preset.title}</span>
                <LatexEquationView latex={preset.latex} size="xs" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
