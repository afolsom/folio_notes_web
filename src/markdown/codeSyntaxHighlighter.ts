export interface CodeLanguageMeta {
  id: string;
  displayName: string;
  shortLabel: string;
  aliases: string[];
}

export const CODE_LANGUAGES: CodeLanguageMeta[] = [
  { id: 'python', displayName: 'Python', shortLabel: 'PY', aliases: ['python', 'py', 'python3'] },
  { id: 'r', displayName: 'R', shortLabel: 'R', aliases: ['r', 'rlang', 'rscript'] },
  {
    id: 'sql',
    displayName: 'SQL',
    shortLabel: 'SQL',
    aliases: ['sql', 'postgres', 'postgresql', 'mysql', 'sqlite', 'tsql', 'plsql'],
  },
  { id: 'javascript', displayName: 'JavaScript', shortLabel: 'JS', aliases: ['javascript', 'js', 'jsx', 'mjs'] },
  { id: 'typescript', displayName: 'TypeScript', shortLabel: 'TS', aliases: ['typescript', 'ts', 'tsx'] },
  { id: 'kotlin', displayName: 'Kotlin', shortLabel: 'KT', aliases: ['kotlin', 'kt', 'kts'] },
  { id: 'java', displayName: 'Java', shortLabel: 'JAVA', aliases: ['java'] },
  { id: 'bash', displayName: 'Bash', shortLabel: 'SH', aliases: ['bash', 'sh', 'shell', 'zsh'] },
  { id: 'json', displayName: 'JSON', shortLabel: 'JSON', aliases: ['json'] },
  { id: 'html', displayName: 'HTML', shortLabel: 'HTML', aliases: ['html', 'xml', 'css'] },
  { id: '', displayName: 'Plain', shortLabel: 'CODE', aliases: ['', 'text', 'txt', 'plain', 'plaintext'] },
];

export function codeLanguageFromTag(rawTag: string | null | undefined): CodeLanguageMeta {
  const norm = (rawTag ?? '').trim().toLowerCase();
  if (!norm) return CODE_LANGUAGES[CODE_LANGUAGES.length - 1];
  return CODE_LANGUAGES.find((l) => l.aliases.includes(norm)) ?? CODE_LANGUAGES[CODE_LANGUAGES.length - 1];
}

export type SyntaxTokenKind =
  | 'plain'
  | 'keyword'
  | 'function'
  | 'string'
  | 'number'
  | 'comment'
  | 'operator';

export interface SyntaxToken {
  start: number;
  end: number;
  kind: SyntaxTokenKind;
}

const PY_KW = new Set(['and','as','assert','async','await','break','case','class','continue','def','del','elif','else','except','finally','for','from','global','if','import','in','is','lambda','match','nonlocal','not','or','pass','raise','return','try','while','with','yield']);
const PY_CONST = new Set(['True','False','None','self','cls']);
const PY_BUILTIN = new Set(['print','len','range','list','dict','set','tuple','str','int','float','bool','open','enumerate','zip','map','filter','sum','min','max','sorted','reversed','type','isinstance','super','abs','round','any','all']);

const R_KW = new Set(['if','else','repeat','while','function','for','in','next','break','library','require','source','return']);
const R_CONST = new Set(['TRUE','FALSE','T','F','NULL','NA','NA_integer_','NA_real_','NA_character_','NA_complex_','Inf','NaN']);
const R_BUILTIN = new Set(['c','data.frame','tibble','ggplot','aes','mutate','filter','select','summarize','summarise','group_by','arrange','mean','median','sd','var','sum','min','max','lm','glm','summary','print','cat','paste','paste0','seq','rep','length','nrow','ncol','head','tail','str','names','read.csv','read_csv','write.csv','factor','matrix','list','vector','apply','lapply','sapply']);

const SQL_KW = new Set(['SELECT','FROM','WHERE','JOIN','INNER','LEFT','RIGHT','FULL','OUTER','CROSS','ON','AS','AND','OR','NOT','IN','IS','LIKE','ILIKE','BETWEEN','EXISTS','GROUP','BY','ORDER','ASC','DESC','HAVING','LIMIT','OFFSET','INSERT','INTO','VALUES','UPDATE','SET','DELETE','CREATE','TABLE','VIEW','INDEX','ALTER','DROP','DISTINCT','UNION','ALL','EXCEPT','INTERSECT','CASE','WHEN','THEN','ELSE','END','WITH','RECURSIVE','PRIMARY','KEY','FOREIGN','REFERENCES','DEFAULT','CONSTRAINT','OVER','PARTITION','WINDOW','TOP','FETCH','FIRST','ROWS','ONLY','USING','RETURNING','TRUNCATE','EXPLAIN']);
const SQL_CONST = new Set(['NULL','TRUE','FALSE']);
const SQL_BUILTIN = new Set(['COUNT','SUM','AVG','MIN','MAX','COALESCE','NULLIF','CAST','CONVERT','CONCAT','SUBSTRING','SUBSTR','LOWER','UPPER','TRIM','LENGTH','REPLACE','NOW','CURRENT_DATE','CURRENT_TIMESTAMP','DATE','DATE_TRUNC','EXTRACT','ROW_NUMBER','RANK','DENSE_RANK','LAG','LEAD','FIRST_VALUE','LAST_VALUE','ROUND','FLOOR','CEIL','ABS','INT','INTEGER','BIGINT','SMALLINT','VARCHAR','CHAR','TEXT','BOOLEAN','BOOL','DECIMAL','NUMERIC','FLOAT','DOUBLE','TIMESTAMP','JSON','JSONB','UUID']);

const JS_KW = new Set(['const','let','var','function','return','if','else','for','while','do','switch','case','break','continue','class','extends','new','this','super','import','export','from','default','async','await','try','catch','finally','throw','typeof','instanceof','in','of','interface','type','enum','implements','readonly','public','private','protected','as','keyof']);
const JS_CONST = new Set(['true','false','null','undefined','NaN','Infinity']);
const JS_BUILTIN = new Set(['console','Math','Promise','Array','Object','JSON','Map','Set','Date','String','Number','Boolean','Error','fetch','setTimeout','setInterval','string','number','boolean','void','any','unknown','never']);

const KT_KW = new Set(['fun','val','var','class','data','sealed','object','interface','enum','package','import','return','if','else','when','switch','case','for','while','do','break','continue','in','is','as','try','catch','finally','throw','throws','public','private','protected','internal','override','open','abstract','suspend','companion','static','final','void','new','extends','implements','this','super','by','lateinit','inline','reified']);
const KT_CONST = new Set(['true','false','null']);
const KT_BUILTIN = new Set(['String','Int','Long','Double','Float','Boolean','Char','Byte','Unit','Any','List','MutableList','Map','MutableMap','Set','Result','Flow','println','print','listOf','mapOf','setOf','mutableListOf','System','Math']);

const SH_KW = new Set(['if','then','else','elif','fi','for','in','do','done','while','until','case','esac','function','return','exit','export','local','readonly','set','unset','shift','source','eval']);
const SH_BUILTIN = new Set(['echo','printf','cd','pwd','ls','grep','awk','sed','curl','wget','git','sudo','chmod','chown','mkdir','rm','cp','mv','cat','head','tail','find','xargs','sort','uniq','wc','tar','ssh','docker','python','python3','Rscript','psql']);

const JSON_CONST = new Set(['true','false','null']);

function isLetter(c: string): boolean {
  return /[A-Za-z]/.test(c);
}
function isDigit(c: string): boolean {
  return c >= '0' && c <= '9';
}
function isHex(c: string): boolean {
  return /[0-9a-fA-F]/.test(c);
}
function isWordChar(c: string, langId: string): boolean {
  return /[A-Za-z0-9_]/.test(c) || (langId === 'r' && c === '.');
}

function scanStringLiteral(line: string, quoteIdx: number, allowTriple: boolean, sqlEscape = false): number {
  const n = line.length;
  const q = line[quoteIdx];
  if (allowTriple && quoteIdx + 2 < n && line[quoteIdx + 1] === q && line[quoteIdx + 2] === q) {
    const close = line.indexOf(q + q + q, quoteIdx + 3);
    return close === -1 ? n : close + 3;
  }
  let i = quoteIdx + 1;
  while (i < n) {
    const ch = line[i];
    if (ch === '\\' && !sqlEscape && i + 1 < n) {
      i += 2;
      continue;
    }
    if (ch === q) {
      if (sqlEscape && i + 1 < n && line[i + 1] === q) {
        i += 2;
        continue;
      }
      return i + 1;
    }
    i++;
  }
  return n;
}

function classifyWord(word: string, isCall: boolean, langId: string): SyntaxTokenKind {
  switch (langId) {
    case 'python':
      if (PY_KW.has(word)) return 'keyword';
      if (PY_CONST.has(word)) return 'number';
      if (PY_BUILTIN.has(word) || isCall) return 'function';
      return 'plain';
    case 'r':
      if (R_KW.has(word)) return 'keyword';
      if (R_CONST.has(word)) return 'number';
      if (R_BUILTIN.has(word) || isCall) return 'function';
      return 'plain';
    case 'sql': {
      const upper = word.toUpperCase();
      if (SQL_KW.has(upper)) return 'keyword';
      if (SQL_CONST.has(upper)) return 'number';
      if (SQL_BUILTIN.has(upper) || isCall) return 'function';
      return 'plain';
    }
    case 'javascript':
    case 'typescript':
      if (JS_KW.has(word)) return 'keyword';
      if (JS_CONST.has(word)) return 'number';
      if (JS_BUILTIN.has(word) || isCall) return 'function';
      return 'plain';
    case 'kotlin':
    case 'java':
      if (KT_KW.has(word)) return 'keyword';
      if (KT_CONST.has(word)) return 'number';
      if (KT_BUILTIN.has(word) || isCall) return 'function';
      return 'plain';
    case 'bash':
      if (SH_KW.has(word)) return 'keyword';
      if (SH_BUILTIN.has(word)) return 'function';
      return 'plain';
    default:
      return 'plain';
  }
}

export function tokenizeCodeLine(line: string, langId: string): SyntaxToken[] {
  if (!line) return [];
  if (!langId) return [{ start: 0, end: line.length, kind: 'plain' }];

  const tokens: SyntaxToken[] = [];
  const emit = (start: number, end: number, kind: SyntaxTokenKind) => {
    if (end <= start) return;
    const last = tokens[tokens.length - 1];
    if (last && last.kind === kind && last.end === start) {
      last.end = end;
    } else {
      tokens.push({ start, end, kind });
    }
  };

  const n = line.length;
  let i = 0;

  if (langId === 'json') {
    while (i < n) {
      const c = line[i];
      if (c === '"') {
        const end = scanStringLiteral(line, i, false);
        let after = end;
        while (after < n && line[after] === ' ') after++;
        emit(i, end, after < n && line[after] === ':' ? 'keyword' : 'string');
        i = end;
      } else if (isDigit(c) || (c === '-' && i + 1 < n && isDigit(line[i + 1]))) {
        let end = i + 1;
        while (end < n && /[0-9.eE+-]/.test(line[end])) end++;
        emit(i, end, 'number');
        i = end;
      } else if (isLetter(c)) {
        let end = i + 1;
        while (end < n && isLetter(line[end])) end++;
        const word = line.slice(i, end);
        emit(i, end, JSON_CONST.has(word) ? 'number' : 'plain');
        i = end;
      } else {
        emit(i, i + 1, 'plain');
        i++;
      }
    }
    return tokens;
  }

  if (langId === 'html') {
    while (i < n) {
      const c = line[i];
      if (line.startsWith('<!--', i)) {
        const close = line.indexOf('-->', i + 4);
        const end = close === -1 ? n : close + 3;
        emit(i, end, 'comment');
        i = end;
      } else if (line.startsWith('/*', i)) {
        const close = line.indexOf('*/', i + 2);
        const end = close === -1 ? n : close + 2;
        emit(i, end, 'comment');
        i = end;
      } else if (c === '<') {
        let end = i + 1;
        if (end < n && (line[end] === '/' || line[end] === '!')) end++;
        while (end < n && /[A-Za-z0-9_:-]/.test(line[end])) end++;
        emit(i, end, 'keyword');
        i = end;
      } else if (c === '"' || c === "'") {
        const end = scanStringLiteral(line, i, false);
        emit(i, end, 'string');
        i = end;
      } else if (c === '>' || (c === '/' && i + 1 < n && line[i + 1] === '>')) {
        const end = c === '/' ? i + 2 : i + 1;
        emit(i, end, 'keyword');
        i = end;
      } else if (c === '#' && i + 3 < n && isHex(line[i + 1])) {
        let end = i + 1;
        while (end < n && isHex(line[end])) end++;
        emit(i, end, 'number');
        i = end;
      } else {
        emit(i, i + 1, 'plain');
        i++;
      }
    }
    return tokens;
  }

  const TWO_OPS = new Set(['==','!=','<=','>=','=>','->','::','&&','||','+=','-=','*=','/=','<>',':=']);

  while (i < n) {
    const c = line[i];
    if ((langId === 'python' || langId === 'r' || langId === 'bash') && c === '#') {
      emit(i, n, 'comment');
      break;
    }
    if (langId === 'sql' && c === '-' && line[i + 1] === '-') {
      emit(i, n, 'comment');
      break;
    }
    if (['javascript','typescript','kotlin','java'].includes(langId) && c === '/' && line[i + 1] === '/') {
      emit(i, n, 'comment');
      break;
    }
    if (['sql','javascript','typescript','kotlin','java'].includes(langId) && c === '/' && line[i + 1] === '*') {
      const close = line.indexOf('*/', i + 2);
      const end = close === -1 ? n : close + 2;
      emit(i, end, 'comment');
      i = end;
      continue;
    }
    if (langId === 'python' && /[frbuFRB]/.test(c) && (line[i + 1] === '"' || line[i + 1] === "'") && (i === 0 || !isWordChar(line[i - 1], langId))) {
      const end = scanStringLiteral(line, i + 1, true);
      emit(i, end, 'string');
      i = end;
      continue;
    }
    if (c === '"' || c === "'" || (c === '`' && ['javascript','typescript','sql','r'].includes(langId))) {
      const end = scanStringLiteral(line, i, langId === 'python' || langId === 'kotlin', langId === 'sql' && c === "'");
      emit(i, end, 'string');
      i = end;
      continue;
    }
    if (['python','kotlin','java'].includes(langId) && c === '@' && i + 1 < n && isLetter(line[i + 1])) {
      let end = i + 1;
      while (end < n && /[A-Za-z0-9_.]/.test(line[end])) end++;
      emit(i, end, 'function');
      i = end;
      continue;
    }
    if (langId === 'bash' && c === '$' && i + 1 < n) {
      let end = i + 1;
      if (line[end] === '{') {
        const close = line.indexOf('}', end + 1);
        end = close === -1 ? n : close + 1;
      } else {
        while (end < n && /[A-Za-z0-9_]/.test(line[end])) end++;
      }
      if (end > i + 1) {
        emit(i, end, 'function');
        i = end;
        continue;
      }
    }
    if (langId === 'r') {
      if (line.startsWith('<<-', i) || line.startsWith('->>', i) || line.startsWith('%>%', i) || line.startsWith(':::', i)) {
        emit(i, i + 3, 'operator'); i += 3; continue;
      }
      if (line.startsWith('<-', i) || line.startsWith('->', i) || line.startsWith('|>', i) || line.startsWith('::', i)) {
        emit(i, i + 2, 'operator'); i += 2; continue;
      }
      if (c === '%') {
        let end = i + 1;
        while (end < n && line[end] !== '%' && !/\s/.test(line[end])) end++;
        if (end < n && line[end] === '%' && end > i + 1) {
          emit(i, end + 1, 'operator'); i = end + 1; continue;
        }
      }
      if (c === '~' || c === '$') {
        emit(i, i + 1, 'operator'); i++; continue;
      }
    }
    if (i + 1 < n && TWO_OPS.has(line.slice(i, i + 2))) {
      emit(i, i + 2, 'operator'); i += 2; continue;
    }
    if (isDigit(c) && (i === 0 || !isWordChar(line[i - 1], langId))) {
      let end = i + 1;
      if (c === '0' && (line[end] === 'x' || line[end] === 'X')) {
        end++;
        while (end < n && /[0-9a-fA-F_]/.test(line[end])) end++;
      } else {
        while (end < n && /[0-9_]/.test(line[end])) end++;
        if (line[end] === '.' && end + 1 < n && isDigit(line[end + 1])) {
          end++;
          while (end < n && /[0-9_]/.test(line[end])) end++;
        }
        if (line[end] === 'e' || line[end] === 'E') {
          let exp = end + 1;
          if (line[exp] === '+' || line[exp] === '-') exp++;
          if (exp < n && isDigit(line[exp])) {
            while (exp < n && isDigit(line[exp])) exp++;
            end = exp;
          }
        }
        if (line[end] === 'L' || line[end] === 'f' || line[end] === 'F') end++;
      }
      emit(i, end, 'number');
      i = end;
      continue;
    }
    if (isLetter(c) || c === '_') {
      let end = i + 1;
      while (end < n && isWordChar(line[end], langId)) end++;
      const word = line.slice(i, end);
      let la = end;
      while (la < n && line[la] === ' ') la++;
      emit(i, end, classifyWord(word, line[la] === '(', langId));
      i = end;
      continue;
    }
    emit(i, i + 1, 'plain');
    i++;
  }
  return tokens;
}

export function syntaxTokenColorVar(kind: SyntaxTokenKind): string {
  switch (kind) {
    case 'keyword': return 'var(--folio-syn-keyword)';
    case 'function': return 'var(--folio-syn-function)';
    case 'string': return 'var(--folio-syn-string)';
    case 'number': return 'var(--folio-syn-number)';
    case 'comment': return 'var(--folio-syn-comment)';
    case 'operator': return 'var(--folio-syn-operator)';
    default: return 'var(--folio-code-ink)';
  }
}
