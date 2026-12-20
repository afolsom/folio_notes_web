export type MathCategory =
  | 'STRUCTURES'
  | 'CALCULUS'
  | 'MATRICES'
  | 'GREEK'
  | 'OPERATORS'
  | 'FORMULAS';

export const MATH_CATEGORIES: Array<{ id: MathCategory; label: string }> = [
  { id: 'STRUCTURES', label: 'Structures' },
  { id: 'CALCULUS', label: 'Calculus' },
  { id: 'MATRICES', label: 'Matrices' },
  { id: 'GREEK', label: 'Greek & Sets' },
  { id: 'OPERATORS', label: 'Operators' },
  { id: 'FORMULAS', label: 'Functions' },
];

export interface MathPaletteItem {
  id: string;
  label: string;
  previewLatex: string;
  insertLatex: string;
  cursorOffset: number;
  selectionLength?: number;
  displayGlyph?: string;
}

export interface MathFormulaPreset {
  id: string;
  title: string;
  latex: string;
}

const sym = (id: string, glyph: string, latex: string): MathPaletteItem => ({
  id,
  label: glyph,
  previewLatex: latex,
  insertLatex: latex,
  cursorOffset: latex.length,
  displayGlyph: glyph,
});

const fn = (id: string, label: string, latex: string, cursorOffset: number): MathPaletteItem => ({
  id,
  label,
  previewLatex: latex,
  insertLatex: latex,
  cursorOffset,
  displayGlyph: label,
});

export const MATH_STRUCTURES: MathPaletteItem[] = [
  { id: 'frac', label: 'Fraction', previewLatex: '\\frac{a}{b}', insertLatex: '\\frac{}{}', cursorOffset: 6 },
  { id: 'sqrt', label: 'Square Root', previewLatex: '\\sqrt{x}', insertLatex: '\\sqrt{}', cursorOffset: 6 },
  { id: 'nthroot', label: 'nth Root', previewLatex: '\\sqrt[n]{x}', insertLatex: '\\sqrt[]{}', cursorOffset: 6 },
  { id: 'sup', label: 'Power', previewLatex: 'x^{n}', insertLatex: '^{}', cursorOffset: 2 },
  { id: 'sub', label: 'Subscript', previewLatex: 'x_{i}', insertLatex: '_{}', cursorOffset: 2 },
  { id: 'subsup', label: 'Sub & Super', previewLatex: 'x_{i}^{n}', insertLatex: '_{}^{}', cursorOffset: 2 },
  { id: 'parens', label: 'Parentheses', previewLatex: '\\left( x \\right)', insertLatex: '\\left(  \\right)', cursorOffset: 7 },
  { id: 'brackets', label: 'Brackets', previewLatex: '\\left[ x \\right]', insertLatex: '\\left[  \\right]', cursorOffset: 7 },
  { id: 'braces', label: 'Set Braces', previewLatex: '\\left\\{ x \\right\\}', insertLatex: '\\left\\{  \\right\\}', cursorOffset: 8 },
  { id: 'abs', label: 'Absolute', previewLatex: '\\left| x \\right|', insertLatex: '\\left|  \\right|', cursorOffset: 7 },
  { id: 'norm', label: 'Norm', previewLatex: '\\left\\| v \\right\\|', insertLatex: '\\left\\|  \\right\\|', cursorOffset: 8 },
  { id: 'ceil', label: 'Ceiling', previewLatex: '\\lceil x \\rceil', insertLatex: '\\lceil  \\rceil', cursorOffset: 7 },
  { id: 'floor', label: 'Floor', previewLatex: '\\lfloor x \\rfloor', insertLatex: '\\lfloor  \\rfloor', cursorOffset: 8 },
  { id: 'hat', label: 'Hat', previewLatex: '\\hat{y}', insertLatex: '\\hat{}', cursorOffset: 5 },
  { id: 'vec', label: 'Vector', previewLatex: '\\vec{v}', insertLatex: '\\vec{}', cursorOffset: 5 },
  { id: 'bar', label: 'Mean Bar', previewLatex: '\\bar{x}', insertLatex: '\\bar{}', cursorOffset: 5 },
  { id: 'overline', label: 'Overline', previewLatex: '\\overline{AB}', insertLatex: '\\overline{}', cursorOffset: 10 },
  { id: 'tilde', label: 'Tilde', previewLatex: '\\tilde{x}', insertLatex: '\\tilde{}', cursorOffset: 7 },
  { id: 'dot', label: 'Time Dot', previewLatex: '\\dot{x}', insertLatex: '\\dot{}', cursorOffset: 5 },
  { id: 'ddot', label: 'Double Dot', previewLatex: '\\ddot{x}', insertLatex: '\\ddot{}', cursorOffset: 6 },
  { id: 'text', label: 'Upright Text', previewLatex: '\\text{text}', insertLatex: '\\text{}', cursorOffset: 6 },
];

export const MATH_CALCULUS: MathPaletteItem[] = [
  { id: 'int_def', label: 'Definite Int', previewLatex: '\\int_{a}^{b} f(x)\\,dx', insertLatex: '\\int_{a}^{b} \\,dx', cursorOffset: 6, selectionLength: 1 },
  { id: 'int_indef', label: 'Integral', previewLatex: '\\int f(x)\\,dx', insertLatex: '\\int  \\,dx', cursorOffset: 5 },
  { id: 'iint', label: 'Double Int', previewLatex: '\\iint_{D} f\\,dA', insertLatex: '\\iint_{D} ', cursorOffset: 7, selectionLength: 1 },
  { id: 'oint', label: 'Contour Int', previewLatex: '\\oint_{C} F\\,ds', insertLatex: '\\oint_{C} ', cursorOffset: 7, selectionLength: 1 },
  { id: 'sum_n', label: 'Summation', previewLatex: '\\sum_{i=1}^{n} x_i', insertLatex: '\\sum_{i=1}^{n} ', cursorOffset: 15 },
  { id: 'sum_inf', label: 'Infinite Sum', previewLatex: '\\sum_{n=0}^{\\infty} a_n', insertLatex: '\\sum_{n=0}^{\\infty} ', cursorOffset: 20 },
  { id: 'prod', label: 'Product', previewLatex: '\\prod_{k=1}^{n} a_k', insertLatex: '\\prod_{k=1}^{n} ', cursorOffset: 16 },
  { id: 'lim_0', label: 'Limit x→0', previewLatex: '\\lim_{x \\to 0} f(x)', insertLatex: '\\lim_{x \\to 0} ', cursorOffset: 15 },
  { id: 'lim_inf', label: 'Limit n→∞', previewLatex: '\\lim_{n \\to \\infty} a_n', insertLatex: '\\lim_{n \\to \\infty} ', cursorOffset: 20 },
  { id: 'deriv', label: 'Derivative', previewLatex: '\\frac{d}{dx}', insertLatex: '\\frac{d}{dx}', cursorOffset: 12 },
  { id: 'deriv2', label: '2nd Deriv', previewLatex: '\\frac{d^2}{dx^2}', insertLatex: '\\frac{d^2}{dx^2}', cursorOffset: 16 },
  { id: 'partial_deriv', label: 'Partial ∂/∂x', previewLatex: '\\frac{\\partial}{\\partial x}', insertLatex: '\\frac{\\partial}{\\partial x}', cursorOffset: 27 },
  { id: 'nabla', label: 'Gradient ∇', previewLatex: '\\nabla f', insertLatex: '\\nabla ', cursorOffset: 7 },
  { id: 'partial_sym', label: 'Partial ∂', previewLatex: '\\partial', insertLatex: '\\partial ', cursorOffset: 9 },
  { id: 'infty', label: 'Infinity ∞', previewLatex: '\\infty', insertLatex: '\\infty', cursorOffset: 6 },
];

export const MATH_MATRICES: MathPaletteItem[] = [
  { id: 'pmatrix_2x2', label: '2×2 Matrix ( )', previewLatex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', insertLatex: '\\begin{pmatrix}\na & b \\\\\nc & d\n\\end{pmatrix}', cursorOffset: 16, selectionLength: 1 },
  { id: 'bmatrix_2x2', label: '2×2 Matrix [ ]', previewLatex: '\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}', insertLatex: '\\begin{bmatrix}\na & b \\\\\nc & d\n\\end{bmatrix}', cursorOffset: 16, selectionLength: 1 },
  { id: 'pmatrix_3x3', label: '3×3 Matrix ( )', previewLatex: '\\begin{pmatrix} 1 & 0 & 0 \\\\ 0 & 1 & 0 \\\\ 0 & 0 & 1 \\end{pmatrix}', insertLatex: '\\begin{pmatrix}\n1 & 0 & 0 \\\\\n0 & 1 & 0 \\\\\n0 & 0 & 1\n\\end{pmatrix}', cursorOffset: 16, selectionLength: 1 },
  { id: 'bmatrix_3x3', label: '3×3 Matrix [ ]', previewLatex: '\\begin{bmatrix} a & b & c \\\\ d & e & f \\\\ g & h & i \\end{bmatrix}', insertLatex: '\\begin{bmatrix}\na & b & c \\\\\nd & e & f \\\\\ng & h & i\n\\end{bmatrix}', cursorOffset: 16, selectionLength: 1 },
  { id: 'vmatrix_2x2', label: 'Determinant | |', previewLatex: '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}', insertLatex: '\\begin{vmatrix}\na & b \\\\\nc & d\n\\end{vmatrix}', cursorOffset: 16, selectionLength: 1 },
  { id: 'col_vec_2', label: '2D Vector', previewLatex: '\\begin{pmatrix} x \\\\ y \\end{pmatrix}', insertLatex: '\\begin{pmatrix}\nx \\\\\ny\n\\end{pmatrix}', cursorOffset: 16, selectionLength: 1 },
  { id: 'col_vec_3', label: '3D Vector', previewLatex: '\\begin{pmatrix} x \\\\ y \\\\ z \\end{pmatrix}', insertLatex: '\\begin{pmatrix}\nx \\\\\ny \\\\\nz\n\\end{pmatrix}', cursorOffset: 16, selectionLength: 1 },
  { id: 'cases', label: 'Piecewise', previewLatex: '\\begin{cases} x & x \\geq 0 \\\\ -x & x < 0 \\end{cases}', insertLatex: '\\begin{cases}\nx & \\text{if } x \\geq 0 \\\\\n-x & \\text{if } x < 0\n\\end{cases}', cursorOffset: 14, selectionLength: 1 },
  { id: 'binom', label: 'Binomial', previewLatex: '\\binom{n}{k}', insertLatex: '\\binom{n}{k}', cursorOffset: 7, selectionLength: 1 },
  { id: 'Bmatrix_2x2', label: 'Braced Matrix', previewLatex: '\\begin{Bmatrix} a & b \\\\ c & d \\end{Bmatrix}', insertLatex: '\\begin{Bmatrix}\na & b \\\\\nc & d\n\\end{Bmatrix}', cursorOffset: 16, selectionLength: 1 },
];

export const MATH_GREEK: MathPaletteItem[] = [
  sym('alpha','α','\\alpha'), sym('beta','β','\\beta'), sym('gamma','γ','\\gamma'), sym('delta','δ','\\delta'),
  sym('epsilon','ε','\\varepsilon'), sym('zeta','ζ','\\zeta'), sym('eta','η','\\eta'), sym('theta','θ','\\theta'),
  sym('kappa','κ','\\kappa'), sym('lambda','λ','\\lambda'), sym('mu','μ','\\mu'), sym('nu','ν','\\nu'),
  sym('xi','ξ','\\xi'), sym('pi','π','\\pi'), sym('rho','ρ','\\rho'), sym('sigma','σ','\\sigma'),
  sym('tau','τ','\\tau'), sym('phi','φ','\\phi'), sym('chi','χ','\\chi'), sym('psi','ψ','\\psi'), sym('omega','ω','\\omega'),
  sym('Gamma','Γ','\\Gamma'), sym('Delta','Δ','\\Delta'), sym('Theta','Θ','\\Theta'), sym('Lambda','Λ','\\Lambda'),
  sym('Xi','Ξ','\\Xi'), sym('Pi','Π','\\Pi'), sym('Sigma','Σ','\\Sigma'), sym('Phi','Φ','\\Phi'), sym('Psi','Ψ','\\Psi'), sym('Omega','Ω','\\Omega'),
  sym('real','ℝ','\\mathbb{R}'), sym('natural','ℕ','\\mathbb{N}'), sym('integer','ℤ','\\mathbb{Z}'),
  sym('rational','ℚ','\\mathbb{Q}'), sym('complex','ℂ','\\mathbb{C}'), sym('expect','𝔼','\\mathbb{E}'),
  sym('prob','ℙ','\\mathbb{P}'), sym('hbar','ℏ','\\hbar'), sym('ell','ℓ','\\ell'),
];

export const MATH_OPERATORS: MathPaletteItem[] = [
  sym('plus','+','+'), sym('minus','−','-'), sym('pm','±','\\pm '), sym('mp','∓','\\mp '),
  sym('times','×','\\times '), sym('cdot','·','\\cdot '), sym('div','÷','\\div '), sym('eq','=','='),
  sym('neq','≠','\\neq '), sym('approx','≈','\\approx '), sym('equiv','≡','\\equiv '), sym('sim','∼','\\sim '),
  sym('propto','∝','\\propto '), sym('lt','<','<'), sym('gt','>','>'), sym('leq','≤','\\leq '), sym('geq','≥','\\geq '),
  sym('ll','≪','\\ll '), sym('gg','≫','\\gg '), sym('in','∈','\\in '), sym('notin','∉','\\notin '),
  sym('subset','⊂','\\subset '), sym('subseteq','⊆','\\subseteq '), sym('cup','∪','\\cup '), sym('cap','∩','\\cap '),
  sym('emptyset','∅','\\emptyset'), sym('forall','∀','\\forall '), sym('exists','∃','\\exists '),
  sym('neg','¬','\\neg '), sym('land','∧','\\land '), sym('lor','∨','\\lor '),
  sym('to','→','\\rightarrow '), sym('leftarrow','←','\\leftarrow '), sym('leftrightarrow','↔','\\leftrightarrow '),
  sym('Rightarrow','⇒','\\Rightarrow '), sym('Leftarrow','⇐','\\Leftarrow '), sym('Leftrightarrow','⇔','\\Leftrightarrow '),
  sym('mapsto','↦','\\mapsto '), sym('therefore','∴','\\therefore '), sym('perp','⊥','\\perp '),
  sym('parallel','∥','\\parallel '), sym('angle','∠','\\angle '), sym('degree','°','\\degree'), sym('ldots','…','\\ldots'),
];

export const MATH_FUNCTIONS: MathPaletteItem[] = [
  fn('sin','sin','\\sin()',5), fn('cos','cos','\\cos()',5), fn('tan','tan','\\tan()',5),
  fn('arcsin','arcsin','\\arcsin()',8), fn('arccos','arccos','\\arccos()',8), fn('arctan','arctan','\\arctan()',8),
  fn('sinh','sinh','\\sinh()',6), fn('cosh','cosh','\\cosh()',6), fn('tanh','tanh','\\tanh()',6),
  fn('log','log','\\log()',5), fn('log2','log₂','\\log_{2}()',9), fn('ln','ln','\\ln()',4),
  fn('exp','exp','\\exp()',5), fn('det','det','\\det()',5), fn('max','max','\\max ',5), fn('min','min','\\min ',5),
  fn('argmax','arg max','\\argmax_{x} ',12), fn('argmin','arg min','\\argmin_{x} ',12),
  fn('gcd','gcd','\\gcd()',5), fn('mod','mod','\\bmod ',6),
];

export const MATH_FORMULA_PRESETS: MathFormulaPreset[] = [
  { id: 'quadratic', title: 'Quadratic Formula', latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}' },
  { id: 'gaussian', title: 'Normal Distribution PDF', latex: 'f(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}} e^{-\\frac{1}{2}\\left(\\frac{x-\\mu}{\\sigma}\\right)^2}' },
  { id: 'euler', title: "Euler's Identity", latex: 'e^{i\\pi} + 1 = 0' },
  { id: 'stddev', title: 'Sample Standard Deviation', latex: 's = \\sqrt{\\frac{1}{n-1}\\sum_{i=1}^{n}(x_i - \\bar{x})^2}' },
  { id: 'bayes', title: "Bayes' Theorem", latex: 'P(A \\mid B) = \\frac{P(B \\mid A)\\,P(A)}{P(B)}' },
  { id: 'pythagorean', title: 'Pythagorean Theorem', latex: 'a^2 + b^2 = c^2' },
  { id: 'taylor', title: 'Taylor Series', latex: 'f(x) = \\sum_{n=0}^{\\infty} \\frac{f^{(n)}(a)}{n!}(x - a)^n' },
  { id: 'regression', title: 'Linear Regression', latex: '\\hat{y} = \\beta_0 + \\beta_1 x + \\varepsilon' },
  { id: 'cauchy_schwarz', title: 'Cauchy–Schwarz Inequality', latex: '\\left| \\sum_{i=1}^{n} a_i b_i \\right|^2 \\leq \\left(\\sum_{i=1}^{n} a_i^2\\right)\\left(\\sum_{i=1}^{n} b_i^2\\right)' },
];

export const MATH_QUICK_KEYS: Array<[string, string]> = [
  ['x','x'], ['y','y'], ['z','z'], ['n','n'], ['i','i'],
  ['0','0'], ['1','1'], ['2','2'], ['+','+'], ['−','-'],
  ['=','='], ['(','('], [')',')'], [',',', '],
];

function endsWithLatexCommand(prefix: string): boolean {
  if (!prefix || !/[A-Za-z]$/.test(prefix)) return false;
  let i = prefix.length - 1;
  while (i >= 0 && /[A-Za-z]/.test(prefix[i])) i--;
  return i >= 0 && prefix[i] === '\\';
}

export function insertMathItem(
  text: string,
  selStart: number,
  selEnd: number,
  item: MathPaletteItem
): { text: string; selStart: number; selEnd: number } {
  const s = Math.max(0, Math.min(Math.min(selStart, selEnd), text.length));
  const e = Math.max(s, Math.min(Math.max(selStart, selEnd), text.length));
  const selected = text.slice(s, e);

  if (selected && !item.selectionLength && item.cursorOffset < item.insertLatex.length) {
    const before = item.insertLatex.slice(0, item.cursorOffset);
    const after = item.insertLatex.slice(item.cursorOffset);
    const next = text.slice(0, s) + before + selected + after + text.slice(e);
    const cursor = s + before.length + selected.length;
    return { text: next, selStart: cursor, selEnd: cursor };
  }

  const needsSpace = s > 0 && /^[A-Za-z]/.test(item.insertLatex) && endsWithLatexCommand(text.slice(0, s));
  const prefix = needsSpace ? ' ' : '';
  const inserted = prefix + item.insertLatex;
  const next = text.slice(0, s) + inserted + text.slice(e);
  const ns = Math.min(next.length, s + prefix.length + item.cursorOffset);
  const ne = Math.min(next.length, ns + (item.selectionLength ?? 0));
  return { text: next, selStart: ns, selEnd: ne };
}

export function insertMathRaw(
  text: string,
  selStart: number,
  selEnd: number,
  raw: string
): { text: string; selStart: number; selEnd: number } {
  const s = Math.max(0, Math.min(Math.min(selStart, selEnd), text.length));
  const e = Math.max(s, Math.min(Math.max(selStart, selEnd), text.length));
  const needsSpace = s > 0 && /^[A-Za-z]/.test(raw) && endsWithLatexCommand(text.slice(0, s));
  const inserted = needsSpace ? ` ${raw}` : raw;
  const next = text.slice(0, s) + inserted + text.slice(e);
  const c = s + inserted.length;
  return { text: next, selStart: c, selEnd: c };
}

function findSinglePlaceholderEnd(text: string, start: number): number {
  if (start >= text.length) return start;
  if (/[A-Za-z0-9]/.test(text[start]) && (start + 1 >= text.length || !/[A-Za-z0-9]/.test(text[start + 1]))) {
    return start + 1;
  }
  return start;
}

export function jumpToNextMathSlot(
  text: string,
  selEnd: number
): { selStart: number; selEnd: number } {
  if (!text) return { selStart: 0, selEnd: 0 };
  const cursor = Math.max(0, Math.min(selEnd, text.length));
  let idx = cursor;
  while (idx < text.length) {
    const ch = text[idx];
    if ((ch === '{' && text[idx + 1] === '}') || (ch === '[' && text[idx + 1] === ']') || (ch === '(' && text[idx + 1] === ')')) {
      return { selStart: idx + 1, selEnd: idx + 1 };
    }
    if (idx === cursor && (ch === '}' || ch === ']' || ch === ')')) {
      const after = idx + 1;
      if (after < text.length && (text[after] === '{' || text[after] === '[' || text[after] === '(')) {
        return { selStart: after + 1, selEnd: after + 1 };
      }
      return { selStart: after, selEnd: after };
    }
    if (ch === '&') {
      let cs = idx + 1;
      while (cs < text.length && text[cs] === ' ') cs++;
      return { selStart: cs, selEnd: findSinglePlaceholderEnd(text, cs) };
    }
    if (ch === '\\' && text[idx + 1] === '\\') {
      let cs = idx + 2;
      while (cs < text.length && (text[cs] === ' ' || text[cs] === '\n')) cs++;
      return { selStart: cs, selEnd: findSinglePlaceholderEnd(text, cs) };
    }
    if (idx > cursor && (ch === '{' || ch === '[')) {
      const inner = idx + 1;
      return { selStart: inner, selEnd: findSinglePlaceholderEnd(text, inner) };
    }
    idx++;
  }
  return { selStart: text.length, selEnd: text.length };
}

export function smartMathBackspace(
  text: string,
  selStart: number,
  selEnd: number
): { text: string; selStart: number; selEnd: number } {
  const s = Math.max(0, Math.min(Math.min(selStart, selEnd), text.length));
  const e = Math.max(s, Math.min(Math.max(selStart, selEnd), text.length));
  if (s !== e) {
    return { text: text.slice(0, s) + text.slice(e), selStart: s, selEnd: s };
  }
  if (s === 0) return { text, selStart: 0, selEnd: 0 };
  if (s < text.length) {
    const p = text[s - 1];
    const n = text[s];
    if ((p === '{' && n === '}') || (p === '[' && n === ']') || (p === '(' && n === ')')) {
      return { text: text.slice(0, s - 1) + text.slice(s + 1), selStart: s - 1, selEnd: s - 1 };
    }
  }
  const del = s - 1;
  if (del > 0 && text[del] === ' ') {
    let scan = del - 1;
    while (scan >= 0 && /[A-Za-z]/.test(text[scan])) scan--;
    if (scan >= 0 && text[scan] === '\\' && scan < del - 1) {
      return { text: text.slice(0, scan) + text.slice(s), selStart: scan, selEnd: scan };
    }
  } else if (/[A-Za-z]/.test(text[del])) {
    let scan = del;
    while (scan >= 0 && /[A-Za-z]/.test(text[scan])) scan--;
    if (scan >= 0 && text[scan] === '\\') {
      return { text: text.slice(0, scan) + text.slice(s), selStart: scan, selEnd: scan };
    }
  }
  return { text: text.slice(0, s - 1) + text.slice(s), selStart: s - 1, selEnd: s - 1 };
}
