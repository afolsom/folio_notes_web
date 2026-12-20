export type AccentKind =
  | 'HAT'
  | 'BAR'
  | 'VEC'
  | 'TILDE'
  | 'DOT'
  | 'DDOT'
  | 'OVERLINE'
  | 'UNDERLINE';

export type LatexNode =
  | { kind: 'row'; children: LatexNode[] }
  | { kind: 'var'; text: string }
  | { kind: 'text'; text: string; bold?: boolean }
  | { kind: 'op'; symbol: string }
  | { kind: 'num'; value: string }
  | { kind: 'space'; em: number }
  | { kind: 'frac'; numerator: LatexNode; denominator: LatexNode }
  | { kind: 'sqrt'; radicand: LatexNode; index?: LatexNode | null }
  | { kind: 'supsub'; base: LatexNode; superscript?: LatexNode | null; subscript?: LatexNode | null }
  | {
      kind: 'bigop';
      symbol: string;
      isWordOp: boolean;
      upper?: LatexNode | null;
      lower?: LatexNode | null;
    }
  | { kind: 'accent'; accentKind: AccentKind; body: LatexNode }
  | { kind: 'delim'; left: string; right: string; body: LatexNode }
  | { kind: 'matrix'; leftDelim: string; rightDelim: string; rows: LatexNode[][] };

export interface InlineMathRun {
  text: string;
  italic: boolean;
  bold: boolean;
  script: 'normal' | 'sup' | 'sub';
}

const GREEK_AND_SYMBOLS: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε',
  zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ',
  lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', omicron: 'ο', pi: 'π', varpi: 'ϖ',
  rho: 'ρ', varrho: 'ϱ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ',
  phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π',
  Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  infty: '∞', partial: '∂', nabla: '∇', hbar: 'ℏ', ell: 'ℓ', aleph: 'ℵ',
  Re: 'ℜ', Im: 'ℑ', wp: '℘',
  pm: '±', mp: '∓', times: '×', cdot: '·', div: '÷', ast: '∗', star: '⋆',
  circ: '∘', bullet: '•', oplus: '⊕', otimes: '⊗', odot: '⊙',
  leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', approx: '≈',
  equiv: '≡', sim: '∼', simeq: '≃', cong: '≅', propto: '∝',
  ll: '≪', gg: '≫', perp: '⊥', parallel: '∥',
  in: '∈', notin: '∉', ni: '∋', subset: '⊂', supset: '⊃',
  subseteq: '⊆', supseteq: '⊇', cup: '∪', cap: '∩', setminus: '∖',
  emptyset: '∅', varnothing: '∅', forall: '∀', exists: '∃', nexists: '∄',
  neg: '¬', lnot: '¬', land: '∧', wedge: '∧', lor: '∨', vee: '∨',
  implies: '⟹', iff: '⟺', therefore: '∴', because: '∵',
  to: '→', rightarrow: '→', leftarrow: '←', leftrightarrow: '↔',
  Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔',
  uparrow: '↑', downarrow: '↓', mapsto: '↦',
  ldots: '…', dots: '…', cdots: '⋯', vdots: '⋮', ddots: '⋱',
  angle: '∠', triangle: '△', degree: '°', prime: '′',
  langle: '⟨', rangle: '⟩', lceil: '⌈', rceil: '⌉',
  lfloor: '⌊', rfloor: '⌋', mid: '∣', vert: '|', Vert: '‖',
  '{': '{', '}': '}', '%': '%', '$': '$', '&': '&', '#': '#', '_': '_',
};

const OPERATOR_SYMBOLS = new Set([
  'pm','mp','times','cdot','div','ast','star','circ','oplus','otimes',
  'leq','le','geq','ge','neq','ne','approx','equiv','sim','simeq','cong',
  'propto','ll','gg','in','notin','subset','supset','subseteq','supseteq',
  'cup','cap','setminus','land','wedge','lor','vee','implies','iff',
  'to','rightarrow','leftarrow','leftrightarrow','Rightarrow','Leftarrow',
  'Leftrightarrow','mapsto','mid',
]);

const BIG_OPERATORS: Record<string, [string, boolean]> = {
  sum: ['∑', false], prod: ['∏', false], coprod: ['∐', false],
  int: ['∫', false], iint: ['∬', false], iiint: ['∭', false], oint: ['∮', false],
  bigcup: ['⋃', false], bigcap: ['⋂', false], bigoplus: ['⨁', false], bigotimes: ['⨂', false],
  lim: ['lim', true], limsup: ['lim sup', true], liminf: ['lim inf', true],
  max: ['max', true], min: ['min', true], sup: ['sup', true], inf: ['inf', true],
  argmax: ['arg max', true], argmin: ['arg min', true],
};

const FUNCTION_NAMES = new Set([
  'sin','cos','tan','cot','sec','csc','arcsin','arccos','arctan',
  'sinh','cosh','tanh','log','ln','lg','exp','det','dim','gcd','lcm',
  'hom','ker','Pr','deg','mod','bmod','pmod','Var','Cov','E',
]);

const BLACKBOARD_BOLD: Record<string, string> = {
  R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', P: 'ℙ', E: '𝔼', F: '𝔽', H: 'ℍ', I: '𝕀', '1': '𝟙',
};

function simplifyRow(nodes: LatexNode[]): LatexNode {
  if (nodes.length === 0) return { kind: 'text', text: '' };
  if (nodes.length === 1) return nodes[0];
  return { kind: 'row', children: nodes };
}

export function parseLatex(latex: string): LatexNode {
  const src = latex.trim();
  let pos = 0;

  const skipWs = () => {
    while (pos < src.length && /\s/.test(src[pos])) pos++;
  };

  const readRawBraceText = (): string => {
    skipWs();
    if (pos >= src.length) return '';
    if (src[pos] !== '{') {
      return src[pos++];
    }
    pos++;
    let depth = 1;
    let out = '';
    while (pos < src.length && depth > 0) {
      const ch = src[pos++];
      if (ch === '{') {
        depth++;
        out += ch;
      } else if (ch === '}') {
        depth--;
        if (depth > 0) out += ch;
      } else {
        out += ch;
      }
    }
    return out;
  };

  const parseDelimiterToken = (): string => {
    skipWs();
    if (pos >= src.length) return '';
    if (src[pos] === '.') {
      pos++;
      return '';
    }
    if (src[pos] === '\\') {
      pos++;
      if (pos >= src.length) return '';
      const ch = src[pos];
      if (!/[A-Za-z]/.test(ch)) {
        pos++;
        return ch;
      }
      const start = pos;
      while (pos < src.length && /[A-Za-z]/.test(src[pos])) pos++;
      const name = src.slice(start, pos);
      return GREEK_AND_SYMBOLS[name] ?? name;
    }
    return src[pos++];
  };

  const parseSequence = (stops: Set<string>): LatexNode[] => {
    const result: LatexNode[] = [];
    while (pos < src.length) {
      skipWs();
      if (pos >= src.length) break;
      const ch = src[pos];
      if (ch === '}' && stops.has('}')) break;
      if (ch === ']' && stops.has(']')) break;
      if (ch === '&' && stops.has('&')) break;
      if (src.startsWith('\\\\', pos) && stops.has('\\\\')) break;
      if (src.startsWith('\\right', pos) && stops.has('\\right')) break;
      if (src.startsWith('\\end{', pos) && stops.has('\\end')) break;
      const atom = parseAtom();
      if (!atom) break;
      result.push(parseScripts(atom));
    }
    return result;
  };

  const parseSingleArgument = (): LatexNode => {
    skipWs();
    if (pos >= src.length) return { kind: 'text', text: '' };
    if (src[pos] === '{') {
      pos++;
      const inner = parseSequence(new Set(['}']));
      if (src[pos] === '}') pos++;
      return simplifyRow(inner);
    }
    return parseAtom() ?? { kind: 'text', text: '' };
  };

  const parseScripts = (base: LatexNode): LatexNode => {
    let sup: LatexNode | null = null;
    let sub: LatexNode | null = null;
    while (pos < src.length) {
      skipWs();
      if (pos >= src.length) break;
      if (src[pos] === '^') {
        pos++;
        sup = parseSingleArgument();
      } else if (src[pos] === '_') {
        pos++;
        sub = parseSingleArgument();
      } else {
        break;
      }
    }
    if (!sup && !sub) return base;
    if (base.kind === 'bigop') {
      return {
        ...base,
        upper: sup ?? base.upper,
        lower: sub ?? base.lower,
      };
    }
    return { kind: 'supsub', base, superscript: sup, subscript: sub };
  };

  const parseEnvironment = (): LatexNode => {
    const env = readRawBraceText().trim();
    const delims: Record<string, [string, string]> = {
      pmatrix: ['(', ')'],
      bmatrix: ['[', ']'],
      Bmatrix: ['{', '}'],
      vmatrix: ['|', '|'],
      Vmatrix: ['‖', '‖'],
      cases: ['{', ''],
    };
    const [leftDelim, rightDelim] = delims[env] ?? ['', ''];
    const rows: LatexNode[][] = [];
    let currentRow: LatexNode[] = [];

    while (pos < src.length) {
      const cell = parseSequence(new Set(['&', '\\\\', '\\end']));
      currentRow.push(simplifyRow(cell));
      skipWs();
      if (src[pos] === '&') {
        pos++;
      } else if (src.startsWith('\\\\', pos)) {
        pos += 2;
        rows.push(currentRow);
        currentRow = [];
      } else if (src.startsWith('\\end{', pos)) {
        pos += 4;
        readRawBraceText();
        break;
      } else {
        break;
      }
    }
    if (currentRow.length > 0) rows.push(currentRow);
    return { kind: 'matrix', leftDelim, rightDelim, rows };
  };

  const parseCommand = (): LatexNode => {
    pos++;
    if (pos >= src.length) return { kind: 'text', text: '\\' };
    const next = src[pos];
    if (!/[A-Za-z]/.test(next)) {
      pos++;
      if (next === ',') return { kind: 'space', em: 0.18 };
      if (next === ';' || next === ':') return { kind: 'space', em: 0.28 };
      if (next === ' ') return { kind: 'space', em: 0.32 };
      if (next === '!') return { kind: 'space', em: 0 };
      if (next === '\\') return { kind: 'space', em: 0.4 };
      return { kind: 'text', text: GREEK_AND_SYMBOLS[next] ?? next };
    }

    const start = pos;
    while (pos < src.length && /[A-Za-z]/.test(src[pos])) pos++;
    const cmd = src.slice(start, pos);

    switch (cmd) {
      case 'frac':
      case 'dfrac':
      case 'tfrac':
      case 'cfrac':
        return { kind: 'frac', numerator: parseSingleArgument(), denominator: parseSingleArgument() };
      case 'binom':
      case 'dbinom':
      case 'tbinom': {
        const top = parseSingleArgument();
        const bot = parseSingleArgument();
        return { kind: 'matrix', leftDelim: '(', rightDelim: ')', rows: [[top], [bot]] };
      }
      case 'sqrt': {
        skipWs();
        let index: LatexNode | null = null;
        if (src[pos] === '[') {
          pos++;
          const idxNodes = parseSequence(new Set([']']));
          if (src[pos] === ']') pos++;
          index = simplifyRow(idxNodes);
        }
        return { kind: 'sqrt', radicand: parseSingleArgument(), index };
      }
      case 'left': {
        const left = parseDelimiterToken();
        const body = simplifyRow(parseSequence(new Set(['\\right', '}'])));
        let right = '';
        if (src.startsWith('\\right', pos)) {
          pos += 6;
          right = parseDelimiterToken();
        }
        return { kind: 'delim', left, right, body };
      }
      case 'right':
        return { kind: 'op', symbol: parseDelimiterToken() };
      case 'begin':
        return parseEnvironment();
      case 'text':
      case 'textrm':
      case 'mathrm':
      case 'operatorname':
        return { kind: 'text', text: readRawBraceText() };
      case 'mathbf':
      case 'textbf':
      case 'boldsymbol':
      case 'bm':
        return { kind: 'text', text: readRawBraceText(), bold: true };
      case 'mathbb': {
        const raw = readRawBraceText();
        const mapped = Array.from(raw, (ch) => BLACKBOARD_BOLD[ch] ?? ch).join('');
        return { kind: 'text', text: mapped };
      }
      case 'hat':
      case 'widehat':
        return { kind: 'accent', accentKind: 'HAT', body: parseSingleArgument() };
      case 'bar':
        return { kind: 'accent', accentKind: 'BAR', body: parseSingleArgument() };
      case 'vec':
        return { kind: 'accent', accentKind: 'VEC', body: parseSingleArgument() };
      case 'tilde':
      case 'widetilde':
        return { kind: 'accent', accentKind: 'TILDE', body: parseSingleArgument() };
      case 'dot':
        return { kind: 'accent', accentKind: 'DOT', body: parseSingleArgument() };
      case 'ddot':
        return { kind: 'accent', accentKind: 'DDOT', body: parseSingleArgument() };
      case 'overline':
        return { kind: 'accent', accentKind: 'OVERLINE', body: parseSingleArgument() };
      case 'underline':
        return { kind: 'accent', accentKind: 'UNDERLINE', body: parseSingleArgument() };
      case 'quad':
        return { kind: 'space', em: 0.8 };
      case 'qquad':
        return { kind: 'space', em: 1.4 };
      case 'limits':
      case 'displaystyle':
      case 'textstyle':
      case 'scriptstyle':
      case 'big':
      case 'Big':
      case 'bigg':
      case 'Bigg':
        return parseAtom() ?? { kind: 'space', em: 0 };
      default: {
        const big = BIG_OPERATORS[cmd];
        if (big) return { kind: 'bigop', symbol: big[0], isWordOp: big[1] };
        if (FUNCTION_NAMES.has(cmd)) return { kind: 'text', text: cmd };
        const sym = GREEK_AND_SYMBOLS[cmd];
        if (sym) {
          return OPERATOR_SYMBOLS.has(cmd) ? { kind: 'op', symbol: sym } : { kind: 'var', text: sym };
        }
        return { kind: 'text', text: cmd };
      }
    }
  };

  const parseAtom = (): LatexNode | null => {
    skipWs();
    if (pos >= src.length) return null;
    const ch = src[pos];
    if (ch === '{') {
      pos++;
      const inner = parseSequence(new Set(['}']));
      if (src[pos] === '}') pos++;
      return simplifyRow(inner);
    }
    if (ch === '\\') return parseCommand();
    if (ch >= '0' && ch <= '9') {
      const start = pos;
      while (pos < src.length && ((src[pos] >= '0' && src[pos] <= '9') || (src[pos] === '.' && src[pos + 1] >= '0' && src[pos + 1] <= '9'))) {
        pos++;
      }
      return { kind: 'num', value: src.slice(start, pos) };
    }
    if (/[A-Za-z]/.test(ch)) {
      pos++;
      return { kind: 'var', text: ch };
    }
    if (ch === "'") {
      pos++;
      return { kind: 'op', symbol: '′' };
    }
    if (ch === '-') {
      pos++;
      return { kind: 'op', symbol: '−' };
    }
    if ('+=<>*/()[],;:!|'.includes(ch)) {
      pos++;
      return { kind: 'op', symbol: ch };
    }
    pos++;
    return { kind: 'text', text: ch };
  };

  return simplifyRow(parseSequence(new Set()));
}

function isComplexInline(node: LatexNode): boolean {
  return (node.kind === 'row' && node.children.length > 1) || node.kind === 'frac';
}

export function latexToInlineRuns(latex: string): InlineMathRun[] {
  const ast = parseLatex(latex);
  const out: InlineMathRun[] = [];

  const flatten = (node: LatexNode, script: 'normal' | 'sup' | 'sub') => {
    switch (node.kind) {
      case 'row':
        node.children.forEach((c) => flatten(c, script));
        break;
      case 'var':
        out.push({ text: node.text, italic: /^[A-Za-z]+$/.test(node.text), bold: false, script });
        break;
      case 'text':
        out.push({ text: node.text, italic: false, bold: Boolean(node.bold), script });
        break;
      case 'num':
        out.push({ text: node.value, italic: false, bold: false, script });
        break;
      case 'op': {
        const pad =
          script === 'normal' && node.symbol.length === 1 && !'()[],;:!\''.includes(node.symbol)
            ? ` ${node.symbol} `
            : node.symbol;
        out.push({ text: pad, italic: false, bold: false, script });
        break;
      }
      case 'space':
        out.push({ text: ' ', italic: false, bold: false, script });
        break;
      case 'frac': {
        const wn = isComplexInline(node.numerator);
        const wd = isComplexInline(node.denominator);
        if (wn) out.push({ text: '(', italic: false, bold: false, script });
        flatten(node.numerator, script);
        if (wn) out.push({ text: ')', italic: false, bold: false, script });
        out.push({ text: '⁄', italic: false, bold: false, script });
        if (wd) out.push({ text: '(', italic: false, bold: false, script });
        flatten(node.denominator, script);
        if (wd) out.push({ text: ')', italic: false, bold: false, script });
        break;
      }
      case 'sqrt': {
        if (node.index) flatten(node.index, 'sup');
        out.push({ text: '√', italic: false, bold: false, script });
        const wrap = isComplexInline(node.radicand);
        if (wrap) out.push({ text: '(', italic: false, bold: false, script });
        flatten(node.radicand, script);
        if (wrap) out.push({ text: ')', italic: false, bold: false, script });
        break;
      }
      case 'supsub':
        flatten(node.base, script);
        if (node.subscript) flatten(node.subscript, 'sub');
        if (node.superscript) flatten(node.superscript, 'sup');
        break;
      case 'bigop':
        out.push({ text: node.symbol, italic: false, bold: false, script });
        if (node.lower) flatten(node.lower, 'sub');
        if (node.upper) flatten(node.upper, 'sup');
        out.push({ text: ' ', italic: false, bold: false, script });
        break;
      case 'accent': {
        flatten(node.body, script);
        const map: Record<AccentKind, string> = {
          HAT: '\u0302', BAR: '\u0304', OVERLINE: '\u0304', VEC: '\u20D7',
          TILDE: '\u0303', DOT: '\u0307', DDOT: '\u0308', UNDERLINE: '\u0332',
        };
        out.push({ text: map[node.accentKind], italic: false, bold: false, script });
        break;
      }
      case 'delim':
        if (node.left && node.left !== '.') out.push({ text: node.left, italic: false, bold: false, script });
        flatten(node.body, script);
        if (node.right && node.right !== '.') out.push({ text: node.right, italic: false, bold: false, script });
        break;
      case 'matrix':
        if (node.leftDelim) out.push({ text: node.leftDelim, italic: false, bold: false, script });
        node.rows.forEach((row, rIdx) => {
          if (rIdx > 0) out.push({ text: '; ', italic: false, bold: false, script });
          row.forEach((cell, cIdx) => {
            if (cIdx > 0) out.push({ text: ', ', italic: false, bold: false, script });
            flatten(cell, script);
          });
        });
        if (node.rightDelim) out.push({ text: node.rightDelim, italic: false, bold: false, script });
        break;
    }
  };

  flatten(ast, 'normal');

  const merged: InlineMathRun[] = [];
  for (const run of out) {
    if (!run.text) continue;
    const prev = merged[merged.length - 1];
    if (prev && prev.italic === run.italic && prev.bold === run.bold && prev.script === run.script) {
      prev.text += run.text;
    } else {
      merged.push({ ...run });
    }
  }
  return merged;
}
