import React, { memo, useMemo } from 'react';
import { parseLatex, type AccentKind, type LatexNode } from '../markdown/latexParser';

interface LatexEquationViewProps {
  latex: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  xs: 12.5,
  sm: 14.5,
  md: 17.5,
  lg: 21,
};

function accentGlyph(kind: AccentKind): string {
  switch (kind) {
    case 'HAT': return 'ˆ';
    case 'BAR': return '¯';
    case 'VEC': return '→';
    case 'TILDE': return '˜';
    case 'DOT': return '·';
    case 'DDOT': return '··';
    default: return '';
  }
}

function renderNode(node: LatexNode, fontSize: number, key: string): React.ReactNode {
  switch (node.kind) {
    case 'row':
      return (
        <span key={key} className="inline-flex items-center flex-nowrap">
          {node.children.map((c, idx) => renderNode(c, fontSize, `${key}-${idx}`))}
        </span>
      );
    case 'var': {
      const isLatin = /^[A-Za-z]+$/.test(node.text);
      return (
        <span
          key={key}
          className={isLatin ? 'italic' : ''}
          style={{ fontSize, lineHeight: 1.15 }}
        >
          {node.text}
        </span>
      );
    }
    case 'text':
      if (!node.text) return null;
      return (
        <span
          key={key}
          className={node.bold ? 'font-bold' : 'font-normal'}
          style={{ fontSize, lineHeight: 1.15 }}
        >
          {node.text}
        </span>
      );
    case 'num':
      return (
        <span key={key} style={{ fontSize, lineHeight: 1.15 }}>
          {node.value}
        </span>
      );
    case 'op': {
      const tight = '()[],;:!\''.includes(node.symbol);
      return (
        <span
          key={key}
          style={{
            fontSize,
            lineHeight: 1.15,
            paddingLeft: tight ? 0 : fontSize * 0.16,
            paddingRight: tight ? 0 : fontSize * 0.16,
          }}
        >
          {node.symbol}
        </span>
      );
    }
    case 'space':
      return <span key={key} style={{ display: 'inline-block', width: fontSize * node.em }} />;
    case 'frac': {
      const childSize = Math.max(9.5, fontSize * 0.8);
      return (
        <span
          key={key}
          className="inline-flex flex-col items-center justify-center align-middle mx-0.5"
          style={{ verticalAlign: 'middle' }}
        >
          <span className="px-1 leading-tight">{renderNode(node.numerator, childSize, `${key}-n`)}</span>
          <span
            className="w-full my-[1px]"
            style={{
              height: Math.max(1, fontSize * 0.06),
              backgroundColor: 'currentColor',
              minWidth: fontSize * 0.65,
            }}
          />
          <span className="px-1 leading-tight">{renderNode(node.denominator, childSize, `${key}-d`)}</span>
        </span>
      );
    }
    case 'sqrt': {
      const idxSize = Math.max(8, fontSize * 0.56);
      return (
        <span key={key} className="inline-flex items-stretch align-middle mx-0.5">
          {node.index && (
            <span className="self-start -mr-1.5 -mt-0.5" style={{ fontSize: idxSize }}>
              {renderNode(node.index, idxSize, `${key}-i`)}
            </span>
          )}
          <span
            className="inline-flex items-center pr-0.5 leading-none select-none"
            style={{ fontSize: fontSize * 1.12, transform: 'translateY(1px)' }}
          >
            √
          </span>
          <span
            className="inline-flex items-center pt-0.5 px-0.5"
            style={{ borderTop: `${Math.max(1, fontSize * 0.06)}px solid currentColor` }}
          >
            {renderNode(node.radicand, fontSize * 0.94, `${key}-r`)}
          </span>
        </span>
      );
    }
    case 'supsub': {
      const sSize = Math.max(8.5, fontSize * 0.66);
      return (
        <span key={key} className="inline-flex items-center align-middle">
          {renderNode(node.base, fontSize, `${key}-b`)}
          <span className="inline-flex flex-col justify-between leading-none ml-[1px]">
            {node.superscript ? (
              <span style={{ transform: 'translateY(-0.28em)' }}>
                {renderNode(node.superscript, sSize, `${key}-sup`)}
              </span>
            ) : (
              <span className="h-[0.2em]" />
            )}
            {node.subscript ? (
              <span style={{ transform: 'translateY(0.18em)' }}>
                {renderNode(node.subscript, sSize, `${key}-sub`)}
              </span>
            ) : null}
          </span>
        </span>
      );
    }
    case 'bigop': {
      const limSize = Math.max(8.5, fontSize * 0.62);
      const symSize = node.isWordOp ? fontSize * 0.92 : fontSize * 1.48;
      return (
        <span key={key} className="inline-flex flex-col items-center justify-center align-middle mx-0.5 leading-none">
          {node.upper && <span className="mb-[1px]">{renderNode(node.upper, limSize, `${key}-u`)}</span>}
          <span className={node.isWordOp ? 'font-normal' : 'leading-none'} style={{ fontSize: symSize }}>
            {node.symbol}
          </span>
          {node.lower && <span className="mt-[1px]">{renderNode(node.lower, limSize, `${key}-l`)}</span>}
        </span>
      );
    }
    case 'accent': {
      if (node.accentKind === 'OVERLINE') {
        return (
          <span
            key={key}
            className="inline-flex items-center px-[1px]"
            style={{ borderTop: '1.25px solid currentColor' }}
          >
            {renderNode(node.body, fontSize, `${key}-o`)}
          </span>
        );
      }
      if (node.accentKind === 'UNDERLINE') {
        return (
          <span
            key={key}
            className="inline-flex items-center px-[1px]"
            style={{ borderBottom: '1.25px solid currentColor' }}
          >
            {renderNode(node.body, fontSize, `${key}-u`)}
          </span>
        );
      }
      return (
        <span key={key} className="relative inline-flex flex-col items-center leading-none">
          <span
            className="leading-none select-none"
            style={{ fontSize: fontSize * 0.68, marginBottom: -fontSize * 0.36 }}
          >
            {accentGlyph(node.accentKind)}
          </span>
          {renderNode(node.body, fontSize, `${key}-a`)}
        </span>
      );
    }
    case 'delim':
      return (
        <span key={key} className="inline-flex items-stretch align-middle mx-[1px]">
          {node.left && (
            <span className="inline-flex items-center pr-0.5 select-none" style={{ fontSize: fontSize * 1.15 }}>
              {node.left}
            </span>
          )}
          <span className="inline-flex items-center">{renderNode(node.body, fontSize, `${key}-b`)}</span>
          {node.right && (
            <span className="inline-flex items-center pl-0.5 select-none" style={{ fontSize: fontSize * 1.15 }}>
              {node.right}
            </span>
          )}
        </span>
      );
    case 'matrix': {
      const cellSize = Math.max(10, fontSize * 0.86);
      const colCount = node.rows.reduce((m, r) => Math.max(m, r.length), 1);
      return (
        <span key={key} className="inline-flex items-stretch align-middle mx-1">
          {node.leftDelim && (
            <span
              className="inline-flex items-center pr-1 select-none"
              style={{
                borderLeft: node.leftDelim === '[' || node.leftDelim === '|' || node.leftDelim === '‖'
                  ? `1.6px solid currentColor`
                  : undefined,
                borderTop: node.leftDelim === '[' ? '1.6px solid currentColor' : undefined,
                borderBottom: node.leftDelim === '[' ? '1.6px solid currentColor' : undefined,
                borderRight: node.leftDelim === '‖' ? '1.4px solid currentColor' : undefined,
                width: node.leftDelim === '[' ? 5 : node.leftDelim === '|' ? 3 : node.leftDelim === '‖' ? 5 : undefined,
                fontSize: node.leftDelim === '(' || node.leftDelim === '{' ? fontSize * Math.max(1.4, node.rows.length * 0.88) : 0,
                lineHeight: 0.9,
              }}
            >
              {node.leftDelim === '(' || node.leftDelim === '{' ? node.leftDelim : ''}
            </span>
          )}
          <span
            className="inline-grid gap-x-2.5 gap-y-1 px-1 py-0.5 items-center justify-items-center"
            style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, auto))` }}
          >
            {node.rows.flatMap((row, rIdx) =>
              Array.from({ length: colCount }, (_, cIdx) => {
                const cell = row[cIdx] ?? { kind: 'text', text: '' };
                return (
                  <span key={`${key}-r${rIdx}-c${cIdx}`} className="inline-flex items-center justify-center">
                    {renderNode(cell, cellSize, `${key}-m-${rIdx}-${cIdx}`)}
                  </span>
                );
              })
            )}
          </span>
          {node.rightDelim && (
            <span
              className="inline-flex items-center pl-1 select-none"
              style={{
                borderRight: node.rightDelim === ']' || node.rightDelim === '|' || node.rightDelim === '‖'
                  ? `1.6px solid currentColor`
                  : undefined,
                borderTop: node.rightDelim === ']' ? '1.6px solid currentColor' : undefined,
                borderBottom: node.rightDelim === ']' ? '1.6px solid currentColor' : undefined,
                borderLeft: node.rightDelim === '‖' ? '1.4px solid currentColor' : undefined,
                width: node.rightDelim === ']' ? 5 : node.rightDelim === '|' ? 3 : node.rightDelim === '‖' ? 5 : undefined,
                fontSize: node.rightDelim === ')' || node.rightDelim === '}' ? fontSize * Math.max(1.4, node.rows.length * 0.88) : 0,
                lineHeight: 0.9,
              }}
            >
              {node.rightDelim === ')' || node.rightDelim === '}' ? node.rightDelim : ''}
            </span>
          )}
        </span>
      );
    }
  }
}

export const LatexEquationView = memo(function LatexEquationView({
  latex,
  size = 'md',
  className = '',
}: LatexEquationViewProps) {
  const ast = useMemo(() => parseLatex(latex), [latex]);
  const fontSize = SIZE_MAP[size];

  if (!latex.trim()) {
    return (
      <span className={`font-editorial italic text-[var(--folio-ink-muted)] text-sm ${className}`}>
        Tap buttons below to build an equation
      </span>
    );
  }

  return (
    <span
      className={`font-editorial inline-flex items-center justify-center whitespace-nowrap text-[var(--folio-math-ink)] ${className}`}
    >
      {renderNode(ast, fontSize, 'root')}
    </span>
  );
});
