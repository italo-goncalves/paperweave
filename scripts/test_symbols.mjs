// Checks src/symbols.ts, the matching of a Work's notation table against its equations.
// Usage: node --no-warnings scripts/test_symbols.mjs   (needs Node 23.6 or later)
import assert from "node:assert/strict";
import { atoms, compileNotation, symbolsIn, unexplained } from "../src/symbols.ts";

const table = [
  { tex: "\\mathbf{y}", meaning: "composition" },
  { tex: "\\mathbf{y}_i", meaning: "assay vector of sample i" },
  { tex: "\\phi_j", meaning: "volume fraction of phase j" },
  { tex: "\\phi_{ke}", meaning: "phase fraction implied by element e in facies k" },
  { tex: "\\bm\\phi_k", meaning: "mean composition of population k" },
  { tex: "\\sigma^2_{\\mathrm{FSE}}", meaning: "relative variance of the FSE" },
  { tex: "S", meaning: "total volume" },
  { tex: "S", meaning: "a support" },
  { tex: "v", meaning: "support volume" },
  { tex: "v_j", meaning: "grain volume" },
  { tex: "n_j", meaning: "expected grain count" },
  { tex: "\\operatorname{clr}", meaning: "centred log-ratio" },
  { tex: "\\psi'", meaning: "trigamma" },
];
const notation = compileNotation(table);
const meanings = (tex) => symbolsIn(tex, notation).map((i) => table[i].meaning);
let passed = 0;
const check = (name, fn) => {
  fn();
  passed++;
};

check("atoms ignore braces, spacing and sizing, and read a word as one atom", () => {
  assert.deepEqual(atoms("\\left( x_{i} \\, \\right)"), ["(", "x", "_i", ")"]);
  assert.deepEqual(atoms("\\mathrm{FSE}"), ["\\mathrm{FSE}"]);
  assert.deepEqual(atoms("\\operatorname{clr}(y)"), ["\\mathrm{clr}", "(", "y", ")"]);
});

check("a subscript comes before a superscript, and \\bm is \\boldsymbol", () => {
  assert.deepEqual(atoms("\\sigma^2_{\\mathrm{FSE}}"), atoms("\\sigma_{\\mathrm{FSE}}^{2}"));
  assert.deepEqual(atoms("\\bm\\phi"), atoms("\\boldsymbol{\\phi}"));
});

check("a subscript holding a command keeps its argument", () => {
  assert.deepEqual(atoms("\\rho_\\mathrm{g}"), atoms("\\rho_{\\mathrm g}"));
  assert.deepEqual(atoms("f_{\\mathbf x}"), ["f", "_\\mathbf{x}"]);
});

check("a font or accent and its letter are one atom", () => {
  assert.deepEqual(atoms("\\mathcal L + \\mathbb{E}[\\bar v_e]"), ["\\mathcal{L}", "+", "\\mathbb{E}", "[", "\\bar{v}", "_e", "]"]);
  assert.deepEqual(atoms("\\bar{\\boldsymbol\\phi}"), ["\\bar{\\boldsymbol{\\phi}}"]);
  const t = [{ tex: "L", meaning: "interval length" }, { tex: "E", meaning: "a constant" }];
  assert.deepEqual(symbolsIn("\\mathcal L = \\mathbb E[L]", compileNotation(t)).map((i) => t[i].meaning), ["interval length"]);
});

check("a letter used with two subscript letters anywhere in the table is no index", () => {
  const t = [{ tex: "c_n", meaning: "Hermite coefficient" }, { tex: "c_e(v)", meaning: "grade of the phase" }];
  const n = compileNotation(t);
  assert.deepEqual(symbolsIn("c_e(v_i) + c_n", n).map((i) => t[i].meaning), ["Hermite coefficient"]);
});

check("a Node's entries replace the Work's for the same symbol, there only", () => {
  const work = [{ tex: "p", meaning: "polynomial" }, { tex: "y", meaning: "grade" }];
  const node = [{ tex: "p", meaning: "probability density" }];
  const n = compileNotation(work, node);
  assert.deepEqual(n.entries.map((e) => `${e.tex} ${e.from}`), ["p node", "y work"]);
  assert.deepEqual(symbolsIn("p(y)", n).map((i) => n.entries[i].meaning), ["probability density", "grade"]);
  assert.deepEqual(symbolsIn("p(y)", compileNotation(work)).map((i) => work[i].meaning), ["polynomial", "grade"]);
});

check("unexplained lists the symbols no entry covers, not operators or digits", () => {
  const n = compileNotation([{ tex: "\\mathbf{y}_i", meaning: "assay" }]);
  assert.deepEqual(unexplained("\\sum_{N'\\ge1}\\Gamma(N'+\\alpha)\\log p(\\mathbf y_i) + \\mathcal L + 2", n), ["N", "\\Gamma", "\\alpha", "p", "\\mathcal{L}"]);
});

check("an environment's name is not read as symbols", () => {
  assert.deepEqual(atoms("\\begin{gathered} x \\\\ y \\end{gathered}"), ["x", "\\\\", "y"]);
  assert.deepEqual(unexplained("\\begin{aligned} a &= 1 \\end{aligned}", compileNotation([])), ["a"]);
});

check("symbols in exponents and ranges are listed, and gaps there reported", () => {
  const n = compileNotation([
    { tex: "n_j", meaning: "expected grain count" },
    { tex: "\\mathcal P", meaning: "set of phases" },
    { tex: "d_\\perp", meaning: "perpendicular distance" },
  ]);
  const shown = (tex) => symbolsIn(tex, n).map((i) => n.entries[i].meaning);
  assert.deepEqual(shown("e^{-n_j}"), ["expected grain count"]);
  assert.deepEqual(shown("\\prod_{j\\in\\mathcal P} e^{-n_j}"), ["set of phases", "expected grain count"]);
  assert.deepEqual(shown("d_\\perp^2"), ["perpendicular distance"]);
  // The index letter j inside the range is not a gap; Q in the upper limit is.
  assert.deepEqual(unexplained("\\prod_{j\\in\\mathcal P} \\sum^{Q} x_{k}", n), ["Q", "x"]);
});

check("an index stands only for an index-like subscript", () => {
  const n = compileNotation([{ tex: "\\phi_j", meaning: "volume fraction" }]);
  assert.deepEqual(symbolsIn("\\phi_k + \\phi_{12}", n), [0]);
  assert.deepEqual(symbolsIn("\\phi_{\\mathrm{sp}}", n), []);
  assert.deepEqual(unexplained("\\phi_{\\mathrm{sp}}", n), ["\\phi"]);
});

check("the longer symbol takes its atoms", () => {
  assert.deepEqual(meanings("\\mathbf{y}_i = \\mathcal C(\\mathbf y)"), ["assay vector of sample i", "composition"]);
  assert.deepEqual(meanings("\\mathbf{y}_i"), ["assay vector of sample i"]);
});

check("a single-letter subscript is an index, unless spelled out", () => {
  assert.deepEqual(meanings("\\phi_k + \\phi_{kj}"), ["volume fraction of phase j"]);
  assert.deepEqual(meanings("\\phi_{ke}"), ["phase fraction implied by element e in facies k"]);
  assert.deepEqual(meanings("\\boldsymbol{\\phi}_2"), ["mean composition of population k"]);
  assert.deepEqual(meanings("\\phi"), []);
});

check("a symbol listed with two index letters matches each letter only", () => {
  const t = [
    { tex: "w_k", meaning: "facies weight" },
    { tex: "w_p", meaning: "piece weight" },
    { tex: "f_k", meaning: "facies latent" },
    { tex: "f_j", meaning: "density" },
  ];
  const n = compileNotation(t);
  const m = (tex) => symbolsIn(tex, n).map((i) => t[i].meaning);
  assert.deepEqual(m("\\sum_p w_p f_p"), ["piece weight"]);
  assert.deepEqual(m("w_k f_j"), ["facies weight", "density"]);
});

check("letters inside a word are not symbols", () => {
  assert.deepEqual(meanings("\\sigma_{\\mathrm{FSE}}^2 = \\frac{1}{n_j}"), ["relative variance of the FSE", "expected grain count"]);
  assert.deepEqual(meanings("\\mathrm{S}"), []);
});

check("a symbol with two meanings shows both, in table order", () => {
  assert.deepEqual(meanings("S = \\sum_j V_j"), ["total volume", "a support"]);
});

check("entries come in order of first occurrence", () => {
  assert.deepEqual(meanings("n_j = v\\phi_j / v_j"), ["expected grain count", "support volume", "volume fraction of phase j", "grain volume"]);
  assert.deepEqual(meanings("\\psi'(n_i) + \\operatorname{clr}"), ["trigamma", "expected grain count", "centred log-ratio"]);
});

check("an empty table matches nothing", () => {
  assert.deepEqual(symbolsIn("x + y", compileNotation([])), []);
});

console.log(`test_symbols: ${passed} checks passed`);
