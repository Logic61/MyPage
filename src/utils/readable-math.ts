const COMMAND_MAP: Record<string, string> = {
  // Negated relations (check before base relation commands)
  napprox: '≉',
  nequiv: '≢',
  neq: '≠',
  ne: '≠',
  notin: '∉',
  nexists: '∄',
  nsubseteq: '⊈',
  nsupseteq: '⊉',
  nless: '≮',
  ngtr: '≯',
  nmid: '∤',

  // Relations
  approx: '≈',
  equiv: '≡',
  sim: '∼',
  simeq: '≃',
  cong: '≅',
  propto: '∝',
  leq: '≤',
  le: '≤',
  geq: '≥',
  ge: '≥',
  ll: '≪',
  gg: '≫',
  in: '∈',
  ni: '∋',
  subset: '⊂',
  subseteq: '⊆',
  subsetneq: '⊊',
  supset: '⊃',
  supseteq: '⊇',
  supsetneq: '⊋',
  perp: '⊥',
  parallel: '∥',
  mid: '∣',
  vdash: '⊢',
  models: '⊨',

  // Arrows
  to: '→',
  rightarrow: '→',
  longrightarrow: '⟶',
  leftarrow: '←',
  longleftarrow: '⟵',
  leftrightarrow: '↔',
  longleftrightarrow: '⟷',
  Rightarrow: '⇒',
  Longrightarrow: '⟹',
  Leftarrow: '⇐',
  Leftrightarrow: '⇔',
  Longleftrightarrow: '⟺',
  iff: '⇔',
  implies: '⇒',
  mapsto: '↦',

  // Operators & sets
  pm: '±',
  mp: '∓',
  times: '×',
  div: '÷',
  cdot: '·',
  cdots: '⋯',
  ldots: '…',
  dots: '…',
  vdots: '⋮',
  ddots: '⋱',
  infty: '∞',
  forall: '∀',
  exists: '∃',
  emptyset: '∅',
  varnothing: '∅',
  nabla: '∇',
  partial: '∂',
  cup: '∪',
  cap: '∩',
  bigcup: '⋃',
  bigcap: '⋂',
  setminus: '∖',
  otimes: '⊗',
  oplus: '⊕',
  bigoplus: '⊕',
  bigotimes: '⊗',
  sum: '∑',
  prod: '∏',
  coprod: '∐',
  int: '∫',
  iint: '∬',
  iiint: '∭',
  oint: '∮',
  oiint: '∯',
  circ: '∘',
  bullet: '•',
  star: '⋆',
  deg: '°',
  angle: '∠',
  triangle: '△',
  neg: '¬',
  lnot: '¬',
  land: '∧',
  lor: '∨',
  wedge: '∧',
  vee: '∨',
  aleph: 'ℵ',
  prime: '′',

  // Greek lowercase
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  varepsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  vartheta: 'ϑ',
  iota: 'ι',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  varpi: 'ϖ',
  rho: 'ρ',
  varrho: 'ϱ',
  sigma: 'σ',
  varsigma: 'ς',
  tau: 'τ',
  upsilon: 'υ',
  phi: 'φ',
  varphi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',

  // Greek uppercase
  Gamma: 'Γ',
  Delta: 'Δ',
  Theta: 'Θ',
  Lambda: 'Λ',
  Xi: 'Ξ',
  Pi: 'Π',
  Sigma: 'Σ',
  Upsilon: 'Υ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',

  // Standard function names
  sin: 'sin',
  cos: 'cos',
  tan: 'tan',
  cot: 'cot',
  sec: 'sec',
  csc: 'csc',
  arcsin: 'arcsin',
  arccos: 'arccos',
  arctan: 'arctan',
  sinh: 'sinh',
  cosh: 'cosh',
  tanh: 'tanh',
  log: 'log',
  ln: 'ln',
  lg: 'lg',
  exp: 'exp',
  lim: 'lim',
  limsup: 'lim sup',
  liminf: 'lim inf',
  sup: 'sup',
  inf: 'inf',
  max: 'max',
  min: 'min',
  arg: 'arg',
  det: 'det',
  dim: 'dim',
  ker: 'ker',
  hom: 'hom',
  gcd: 'gcd',
  lcm: 'lcm',
  bmod: ' mod ',
  mod: ' mod ',
  rank: 'rank',
  tr: 'tr',
  sgn: 'sgn',
  span: 'span',

  // Spacing / sizing
  quad: ' ',
  qquad: ' ',
  left: '',
  right: '',
  big: '',
  Big: '',
  bigg: '',
  Bigg: '',
  limits: '',
  nolimits: '',
  displaystyle: '',
  textstyle: '',
};

const BLACKBOARD_MAP: Record<string, string> = {
  R: 'ℝ',
  N: 'ℕ',
  Z: 'ℤ',
  Q: 'ℚ',
  C: 'ℂ',
  P: 'ℙ',
  F: '𝔽',
  E: '𝔼',
  H: 'ℍ',
  K: '𝕂',
};

const NEGATED_MAP: Record<string, string> = {
  '=': '≠',
  approx: '≉',
  equiv: '≢',
  in: '∉',
  subset: '⊄',
  subseteq: '⊈',
  supset: '⊅',
  supseteq: '⊉',
  sim: '≁',
  simeq: '≄',
  cong: '≇',
  le: '≰',
  leq: '≰',
  ge: '≱',
  geq: '≱',
  mid: '∤',
  parallel: '∦',
};

const WRAPPER_COMMANDS = new Set([
  'text', 'textrm', 'textit', 'textbf', 'mathrm', 'mathbf', 'mathit',
  'mathcal', 'mathscr', 'mathsf', 'mathtt', 'operatorname', 'mbox',
]);

function skipSpaces(input: string, index: number): number {
  while (index < input.length && /\s/.test(input[index])) index++;
  return index;
}

function readGroup(input: string, index: number): { value: string; next: number } | null {
  const start = skipSpaces(input, index);
  if (start >= input.length) return null;
  if (input[start] === '{') {
    let depth = 0;
    for (let i = start; i < input.length; i++) {
      if (input[i] === '\\' && i + 1 < input.length) {
        i++;
        continue;
      }
      if (input[i] === '{') depth++;
      else if (input[i] === '}') {
        depth--;
        if (depth === 0) return { value: input.slice(start + 1, i), next: i + 1 };
      }
    }
    return { value: input.slice(start + 1), next: input.length };
  }
  if (input[start] === '\\') {
    const cmd = input.slice(start + 1).match(/^[a-zA-Z]+|./)?.[0] ?? '';
    return { value: '\\' + cmd, next: start + 1 + cmd.length };
  }
  return { value: input[start], next: start + 1 };
}

function wrapFractionPart(part: string): string {
  const trimmed = part.trim();
  if (/^[a-zA-Z0-9α-ωΑ-Ω′]+$/.test(trimmed)) return trimmed;
  return `(${trimmed})`;
}

/** Convert a TeX expression (without surrounding `$`) into readable plain Unicode text. */
export function readableMath(tex: string): string {
  const source = tex.replace(/(?<!\\)%[^\n]*/g, '').trim();
  if (!source) return '';

  let out = '';
  for (let i = 0; i < source.length; ) {
    const ch = source[i];
    if (ch === '\\') {
      const rest = source.slice(i + 1);
      const word = rest.match(/^[a-zA-Z]+/)?.[0];
      if (!word) {
        const sym = rest[0] ?? '';
        if (sym === ',' || sym === ';' || sym === ':' || sym === ' ') out += ' ';
        else if (sym === '!') { /* thin negative space */ }
        else if (sym === '\\') out += ' ';
        else if (['{', '}', '%', '$', '&', '#', '_'].includes(sym)) out += sym;
        i += 1 + sym.length;
        continue;
      }
      i += 1 + word.length;

      if (word === 'not') {
        const nextIdx = skipSpaces(source, i);
        if (source[nextIdx] === '=') {
          out += '≠';
          i = nextIdx + 1;
          continue;
        }
        if (source[nextIdx] === '\\') {
          const target = source.slice(nextIdx + 1).match(/^[a-zA-Z]+/)?.[0];
          if (target && target in NEGATED_MAP) {
            out += NEGATED_MAP[target];
            i = nextIdx + 1 + target.length;
            continue;
          }
        }
        out += '¬';
        continue;
      }

      if (word === 'mathbb') {
        const arg = readGroup(source, i);
        if (arg) {
          const inner = arg.value.trim();
          out += inner.split('').map(c => BLACKBOARD_MAP[c] ?? c).join('');
          i = arg.next;
          continue;
        }
      }

      if (word === 'frac' || word === 'dfrac' || word === 'tfrac' || word === 'cfrac') {
        const num = readGroup(source, i);
        const den = num ? readGroup(source, num.next) : null;
        if (num && den) {
          out += `${wrapFractionPart(readableMath(num.value))}/${wrapFractionPart(readableMath(den.value))}`;
          i = den.next;
          continue;
        }
      }

      if (word === 'sqrt') {
        const nextIdx = skipSpaces(source, i);
        let rootPrefix = '√';
        let after = nextIdx;
        if (source[nextIdx] === '[') {
          const end = source.indexOf(']', nextIdx + 1);
          if (end > nextIdx) {
            rootPrefix = `(${readableMath(source.slice(nextIdx + 1, end))})√`;
            after = end + 1;
          }
        }
        const arg = readGroup(source, after);
        if (arg) {
          const inner = readableMath(arg.value);
          out += /[\s+\-*/]/.test(inner) ? `${rootPrefix}(${inner})` : `${rootPrefix}${inner}`;
          i = arg.next;
          continue;
        }
      }

      if (WRAPPER_COMMANDS.has(word)) {
        const arg = readGroup(source, i);
        if (arg) {
          out += readableMath(arg.value);
          i = arg.next;
          continue;
        }
      }

      if (word in COMMAND_MAP) {
        const replacement = COMMAND_MAP[word];
        // Keep word boundaries around alphabetic function names like `sin x`
        if (/^[a-zA-Z]/.test(replacement) && /[a-zA-Z0-9]$/.test(out)) out += ' ';
        out += replacement;
        if (/[a-zA-Z]$/.test(replacement) && /^[a-zA-Z]/.test(source.slice(skipSpaces(source, i)))) {
          out += ' ';
        }
        continue;
      }

      out += word;
      continue;
    }

    if (ch === '{' || ch === '}') {
      const group = readGroup(source, i);
      if (ch === '{' && group) {
        out += readableMath(group.value);
        i = group.next;
      } else {
        i++;
      }
      continue;
    }

    if (ch === '^' || ch === '_') {
      const group = readGroup(source, i + 1);
      if (group) {
        const inner = readableMath(group.value);
        out += inner.length === 1 || /^[a-zA-Z0-9,]+$/.test(inner) ? `${ch}${inner}` : `${ch}(${inner})`;
        i = group.next;
        continue;
      }
    }

    out += ch;
    i++;
  }

  return out
    .replace(/\s*([≈≉≠≡≢≤≥≪≫∈∉∋⊂⊆⊊⊄⊈⊃⊇⊋⊅⊉∼≃≅∝⊥∥∣∤∦⊢⊨⊗⊕→⟶←⟵↔⟷⇒⟹⇐⇔⟺↦])\s*/g, ' $1 ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?，。；：！？)\]])/g, '$1')
    .replace(/([(\[])\s+/g, '$1')
    .trim();
}

/** Replace inline `$...$` expressions in plain text with readable Unicode math. */
export function formatInlineMath(text: string): string {
  return text.replace(/\$([^$\n]+)\$/g, (_, expr: string) => {
    const rendered = readableMath(expr);
    return rendered ? rendered : '';
  });
}
