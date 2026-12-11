/**
 * Notation: what each symbol in a Work's equations means.
 *
 * Entries come from two places. The Work's Notation table (notation.yaml) holds symbols
 * that keep one meaning throughout; a Node may add its own entries (its `notation` header),
 * which hold in that Node and replace Work entries for the same symbol there. So a letter the
 * Work reuses (p a polynomial in one Node, p(y) a density in another) gets the right meaning
 * where it is read, and a symbol defined in passing ("where N is the count") can be listed
 * beside the equations of the Node that defines it.
 *
 * A display equation is matched against the entries on its TeX. Both sides are cut into
 * atoms: a command (`\phi`), a character (`y`), a letter in a font or with an accent
 * (`\mathcal{L}`, `\bar{v}`, `\boldsymbol{\phi}`: one atom, so `\mathcal L` is not `L`), a word
 * in an upright font (`\mathrm{FSE}`: one atom, so its letters are not symbols), or a whole
 * subscript or superscript (`_{ke}` is the one atom `_k e`). Braces, spacing and delimiter
 * sizing are ignored, `\bm` is `\boldsymbol`, and a subscript is put before a superscript, so
 * `\sigma^2_{\mathrm{FSE}}` and `\sigma_{\mathrm{FSE}}^2` agree.
 *
 * Longer symbols are matched first and take their atoms, so `\mathbf{y}_i` is not also read
 * as `\mathbf{y}`. A single-letter subscript is an index, `\phi_j` also matching `\phi_k`
 * and `\phi_{kj}`, only when the entries write that symbol with no other subscript letter:
 * with `c_n` and `c_e(v)` both present, `c_n` matches only `c_n`. Entries with the same
 * symbol all match, so a symbol with two meanings shows both.
 */

export interface NotationEntry {
  /** One symbol, in TeX. */
  tex: string;
  /** One line of inline Markdown. */
  meaning: string;
}

/** An entry as used for one Node: from the Node's own notation, or from the Work's table. */
export interface ScopedEntry extends NotationEntry {
  from: "node" | "work";
}

interface Pattern {
  atoms: string[];
  /** Positions of single-letter subscripts, which match any subscript. */
  wildcards: Set<number>;
  /** Indices of the entries with this symbol. */
  entries: number[];
}

export interface Notation {
  entries: ScopedEntry[];
  /** Matching order: more atoms first, then spelled-out subscripts before indices. */
  patterns: Pattern[];
}

const IGNORED = new Set(
  ["\\,", "\\;", "\\:", "\\!", "\\ ", "\\quad", "\\qquad", "\\left", "\\right", "\\middle", "\\displaystyle", "\\textstyle",
   "\\limits", "\\nolimits"].concat(["big", "Big", "bigg", "Bigg"].flatMap((b) => [b, b + "l", b + "r", b + "m"].map((c) => "\\" + c))),
);
const ALIASES: Record<string, string> = { "\\bm": "\\boldsymbol", "\\pmb": "\\boldsymbol" };
/** Commands whose argument is a word, read as one atom. */
const WORDS = new Set(["\\mathrm", "\\text", "\\textrm", "\\textit", "\\mathit", "\\mathsf", "\\texttt", "\\mathtt", "\\operatorname", "\\operatorname*"]);
/** Fonts and accents: the command and its argument make one atom, `\mathcal{L}`. */
const MARKS = new Set(["\\mathbf", "\\boldsymbol", "\\bm", "\\pmb", "\\vec", "\\mathcal", "\\mathbb", "\\mathfrak", "\\mathscr",
  "\\bar", "\\hat", "\\tilde", "\\overline", "\\widehat", "\\widetilde", "\\check", "\\dot", "\\ddot", "\\breve"]);
const GREEK = new Set(["alpha", "beta", "gamma", "delta", "epsilon", "varepsilon", "zeta", "eta", "theta", "vartheta", "iota", "kappa",
  "lambda", "mu", "nu", "xi", "pi", "varpi", "rho", "varrho", "sigma", "varsigma", "tau", "upsilon", "phi", "varphi", "chi", "psi",
  "omega", "Gamma", "Delta", "Theta", "Lambda", "Xi", "Pi", "Sigma", "Upsilon", "Phi", "Psi", "Omega", "ell"].map((g) => "\\" + g));

/** The text of the brace group opening at s[i], and the index after it. */
function group(s: string, i: number): [string, number] {
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === "\\") j++;
    else if (s[j] === "{") depth++;
    else if (s[j] === "}" && --depth === 0) return [s.slice(i + 1, j), j + 1];
  }
  return [s.slice(i + 1), s.length];
}

function skipSpace(s: string, i: number): number {
  while (i < s.length && /\s/.test(s[i])) i++;
  return i;
}

/** One argument (a group, a command with its own argument, or a character) starting at s[i]. */
function argument(s: string, i: number): [string, number] {
  i = skipSpace(s, i);
  if (s[i] === "{") return group(s, i);
  if (s[i] !== "\\") return [s[i] ?? "", i + 1];
  const m = /^\\([A-Za-z]+\*?|.)/.exec(s.slice(i))!;
  let end = i + m[0].length;
  if (WORDS.has(m[0]) || MARKS.has(m[0])) end = argument(s, end)[1];
  return [s.slice(i, end), end];
}

/** An atom, and for a subscript or superscript the TeX inside it. */
interface Token {
  atom: string;
  inner?: string;
}

function tokens(tex: string): Token[] {
  const out: Token[] = [];
  for (let i = 0; i < tex.length; ) {
    const c = tex[i];
    if (/\s/.test(c) || c === "{" || c === "}" || c === "&") {
      i++;
    } else if (c === "_" || c === "^") {
      const [arg, next] = argument(tex, i + 1);
      out.push({ atom: c + atoms(arg).join(" "), inner: arg });
      i = next;
    } else if (c === "\\") {
      const m = /^\\([A-Za-z]+\*?|.)/.exec(tex.slice(i))!;
      i += m[0].length;
      if (m[0] === "\\begin" || m[0] === "\\end") {
        // An environment's name (aligned, gathered, cases) is not part of the math.
        i = argument(tex, i)[1];
      } else if (WORDS.has(m[0])) {
        const [word, next] = argument(tex, i);
        out.push({ atom: `\\mathrm{${word.replace(/\s+/g, "")}}` });
        i = next;
      } else if (MARKS.has(m[0])) {
        const [arg, next] = argument(tex, i);
        out.push({ atom: `${ALIASES[m[0]] ?? m[0]}{${atoms(arg).join(" ")}}` });
        i = next;
      } else if (!IGNORED.has(m[0])) {
        out.push({ atom: ALIASES[m[0]] ?? m[0] });
      }
    } else {
      out.push({ atom: c });
      i++;
    }
  }
  for (let i = 0; i + 1 < out.length; i++) {
    if (out[i].atom[0] === "^" && out[i + 1].atom[0] === "_") [out[i], out[i + 1]] = [out[i + 1], out[i]];
  }
  return out;
}

export function atoms(tex: string): string[] {
  return tokens(tex).map((t) => t.atom);
}

const isIndex = (atom: string) => /^_[a-z]$/.test(atom);
/** A subscript made only of index letters and digits (`_k`, `_{kj}`, `_1`), which an index may stand for. */
const isIndexLike = (atom: string) => /^_[a-z0-9]( [a-z0-9,])*$/.test(atom);

/**
 * The entries in force in one Node: its own, then the Work's for every symbol it does not
 * define itself. Without Node entries, the Work's table alone.
 */
export function compileNotation(work: NotationEntry[], node: NotationEntry[] = []): Notation {
  const own = new Set(node.map((e) => atoms(e.tex).join("\u0000")));
  const entries: ScopedEntry[] = [
    ...node.map((e) => ({ ...e, from: "node" as const })),
    ...work.filter((e) => !own.has(atoms(e.tex).join("\u0000"))).map((e) => ({ ...e, from: "work" as const })),
  ];

  // The subscript letters each symbol is written with, anywhere in the entries: `c_n` and
  // `c_e(v)` give c the letters {n, e}, so neither subscript is an index.
  const letters = new Map<string, Set<string>>();
  const spelled = entries.map((e) => atoms(e.tex));
  for (const a of spelled) {
    a.forEach((atom, i) => {
      if (!isIndex(atom)) return;
      const base = a.slice(0, i).join("\u0000");
      letters.set(base, (letters.get(base) ?? new Set()).add(atom));
    });
  }

  const byKey = new Map<string, Pattern>();
  spelled.forEach((a, index) => {
    if (!a.length) return;
    const key = a.join("\u0000");
    const p = byKey.get(key) ?? {
      atoms: a,
      wildcards: new Set(a.flatMap((atom, i) => (isIndex(atom) && letters.get(a.slice(0, i).join("\u0000"))!.size === 1 ? [i] : []))),
      entries: [],
    };
    p.entries.push(index);
    byKey.set(key, p);
  });
  const patterns = [...byKey.values()].sort((p, q) => q.atoms.length - p.atoms.length || p.wildcards.size - q.wildcards.size);
  return { entries, patterns };
}

/**
 * Entries found in `tex` (entry → order of first occurrence) and symbols no entry explains.
 * A subscript or superscript no entry takes as a whole is searched inside too, so the
 * symbols of an exponent (`e^{-n_j}`) or a range (`\prod_{j\in\mathcal P}`) are listed.
 * Inside a subscript, a lone lowercase letter is an index and is neither matched nor reported.
 */
function match(tex: string, notation: Notation, inSubscript = false, at = 0, width = 1, found = new Map<number, number>(), loose: string[] = []) {
  const t = tokens(tex);
  const a = t.map((x) => x.atom);
  const taken = a.map((atom) => inSubscript && /^[a-z]$/.test(atom));
  for (const p of notation.patterns) {
    const n = p.atoms.length;
    for (let i = 0; i + n <= a.length; i++) {
      let ok = true;
      for (let k = 0; k < n && ok; k++) {
        ok = !taken[i + k] && (p.wildcards.has(k) ? isIndexLike(a[i + k]) : a[i + k] === p.atoms[k]);
      }
      if (!ok) continue;
      for (let k = 0; k < n; k++) taken[i + k] = true;
      for (const e of p.entries) if (!found.has(e)) found.set(e, at + (i * width) / (a.length + 1));
    }
  }
  t.forEach((x, i) => {
    if (taken[i]) return;
    // Positions inside a script fall between this atom and the next, keeping the order.
    const pos = at + (i * width) / (a.length + 1);
    if (x.inner !== undefined) {
      if (!(x.atom[0] === "_" && isIndexLike(x.atom))) match(x.inner, notation, x.atom[0] === "_", pos, width / (a.length + 1), found, loose);
    } else if (isSymbol(x.atom)) {
      loose.push(x.atom);
    }
  });
  return { found, loose };
}

/** Indices of the entries whose symbol occurs in `tex`, in order of first occurrence. */
export function symbolsIn(tex: string, notation: Notation): number[] {
  return [...match(tex, notation).found].sort((x, y) => x[1] - y[1] || x[0] - y[0]).map(([e]) => e);
}

/** A letter, Greek letter, or marked letter (`\mathcal{L}`, `\bar{v}`): something a Reader may need explained. */
export function isSymbol(atom: string): boolean {
  if (/^[A-Za-z]$/.test(atom) || GREEK.has(atom)) return true;
  const m = /^(\\[A-Za-z]+)\{(.*)\}$/.exec(atom);
  return !!m && MARKS.has(m[1]) && m[2].split(" ").some(isSymbol);
}

/** Symbols in `tex` that no entry explains, each once, in order of first occurrence. */
export function unexplained(tex: string, notation: Notation): string[] {
  return [...new Set(match(tex, notation).loose)];
}
