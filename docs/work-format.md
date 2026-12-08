# Work format

Each Work is stored as a folder. The reading app loads the folder as-is; it is never compiled.

```
works/<work-id>/
├── manifest.yaml      # title, authors, Abstract, Result order, Conclusion, Figures
├── references.yaml    # citation key → reference fields
├── notation.yaml      # optional: the Notation table, symbol → meaning
├── figures/           # image files that Figures point to
└── nodes/
    └── <node-id>.md   # one file per Node
```

## manifest.yaml

```yaml
id: deep-gp-networks
title: Uncertainty propagation in deep Gaussian process networks
authors: [Ítalo Gomes Gonçalves, Florian Wellmann]
year: 2023
venue: Mathematical Geosciences
doi: https://doi.org/10.1007/s11004-025-10187-4   # optional, shown as a link
abstract: |
  Markdown text.
results: [result-vein, result-gold, result-solar]   # Results list order, set by the author
conclusion: conclusion
order: [context-intro, gp-node, ...]   # optional: every Node id in Paper order (ADR 0003)
figures:
  fig-vein:
    file: figures/vein.jpg
    caption: Markdown caption.
```

- **`order`** is optional. When it is missing, the Paper order is computed: Context, Concepts (each followed by its Primers), Methods, Results, Discussions, Conclusion; within a type, what a Node depends on comes first. When present, it must list every Node once and follow that grouping. LaTeX → Work writes it when the order in which the Nodes were written differs from the computed one.

## references.yaml

One entry per citation key, with BibTeX-like fields (ADR 0004). The citation label and the formatted text are not stored; PaperWeave's author-year style derives them.

```yaml
Damianou2013:
  type: inproceedings        # article | inproceedings | incollection | book | thesis | report | misc
  author: ["Damianou, Andreas C.", "Lawrence, Neil D."]   # "Family, Given", in order
  year: 2013
  title: Deep Gaussian processes
  booktitle: International Conference on Artificial Intelligence and Statistics
  volume: 31
  pages: 207–215
  doi: 10.1007/...           # optional, bare DOI; shown as https://doi.org/…
```

## notation.yaml

Optional. The Work's **Notation table**: one entry per symbol that keeps one meaning throughout the Work, in the order a Reader should see them. A Node adds the symbols of its own (defined in its text, or meaning something else there) in its `notation` header, below. When the pointer is over a display equation (or it has keyboard focus), the app lists the entries whose symbol occurs in it, in order of first occurrence: the Node's own entries, and the Work's for every symbol the Node does not define itself. The Linear version prints the table before the References, and a Node's own entries after the Node.

```yaml
- tex: \mathbf{y}
  meaning: composition of a sample, by volume unless stated
- tex: \phi_j
  meaning: volume fraction of phase $j$ in the lot, as in Equation [[#eq-mean]]
```

- **`tex`** is one symbol, written as it is written in the equations (KaTeX TeX, one line, no `$`). Split "$a_i$, $a_L$" into two entries, and leave out argument placeholders: `f`, not `f(\mathbf{x})`.
- **`meaning`** is one line of inline syntax, like a Note's text: text, inline math, citations, Inline links and equation references.
- **Matching** (src/symbols.ts) compares atoms, not characters: braces, spacing and `\left`/`\right` are ignored; a letter with a font or accent is one atom (`\mathcal{L}` is not `L`, `\bar{v}` is not `v`); a word in `\mathrm{…}`, `\text{…}` or `\operatorname{…}` is one atom (so the S of `\mathrm{FSE}` is not the symbol $S$); `\bm` is `\boldsymbol`; and a subscript may come before or after a superscript. Longer symbols are matched first, so `\mathbf{y}_i` is not also read as `\mathbf{y}`. A single-letter subscript is an index, `\phi_j` also matching `\phi_k`, `\phi_{kj}` and `\phi_1` (but not `\phi_{\mathrm{sp}}`), only when the entries in force write that symbol with no other subscript letter: with `c_n` and `c_e(v)`, or `w_k` and `w_p`, each matches only its own letter. A subscript or superscript no entry covers as a whole is searched inside, so the symbols of an exponent (`e^{-n_j}`) or of a range (`\prod_{j\in\mathcal P}`) are shown and checked too; a lone lowercase letter inside a subscript is taken for an index and needs no entry. A superscript label such as the `(i)` of `Y^{(i)}_S` is not an index: write it into the entry. Environment names (`\begin{aligned}`) are not read. A symbol with two entries (two meanings) shows both.
- **Checking:** `node --no-warnings scripts/notation_check.mjs works/<id>` prints, for every display equation, the meanings a Reader sees and the symbols no entry explains (`--gaps` for only those, `--strict` to fail on any). A Work written in PaperWeave from the start should pass `--strict`: each symbol is defined where it is introduced, in the Node that introduces it.
- In LaTeX, an entry of the Work's table is `\notation{symbol}{meaning}` in the preamble.

## Node files

A YAML header followed by a Markdown body.

```markdown
---
id: sde-node              # same as the filename; stable
type: method              # result | method | concept | primer | context | discussion | conclusion
title: SDE node
contribution: true        # optional, defaults to false
edges:                    # optional; only the Edge types this Node actually has
  uses: [gp-node]
  relies_on: [covariance-stationarity]
notation:                 # optional; this Node's own symbols, as in notation.yaml
  - tex: N
    meaning: number of grains in the sample
---

## Gist
One line. Required for every type except primer.

## Summary
One paragraph. Optional.

## Full
Complete content. Optional.
```

- **Detail tiers** are the `## Gist`, `## Summary` and `## Full` headings, in that order. If a tier is missing, the next shorter one is shown instead. Headings of level 3 and below are free to use inside a tier.
- **Primers** have no tier headings. The whole body is their single level.
- **Notation** lists the symbols this Node's equations use with a meaning of their own: defined in its text, missing from the Work's Notation table, or meaning something else here. Each entry replaces the Work's entry for the same symbol in this Node only. In LaTeX, `\notation{symbol}{meaning}` lines right after the Node's Edge commands.
- **Edge keys** and which Node types they may connect (the source is the Node whose file declares the Edge):

  | key           | from               | to                |
  |---------------|--------------------|-------------------|
  | `uses`        | result, method     | method            |
  | `relies_on`   | result, method, concept | concept      |
  | `supports`    | result             | result            |
  | `explains`    | primer             | concept           |
  | `discusses`   | discussion         | any               |
  | `situates`    | context            | any               |
  | `synthesises` | conclusion         | result            |

## Body syntax

- **Inline link:** `[[node-id]]` or `[[node-id|shown text]]`. For navigation only; it never creates an Edge (ADR 0001).
- **Figure:** `![[fig-id]]` on a line of its own. The image and caption come from `manifest.yaml`. A Figure may appear in more than one Node.
- **Citation:** `[@Key]` in parentheses, `@Key` in running text, and `[@Key1; @Key2]` for several. Keys are looked up in `references.yaml`.
- **Math:** `$…$` inline and `$$…$$` for display, rendered with KaTeX. Use `\boldsymbol` (not `\pmb`) and `\operatorname{Diag}`. For multi-line math use `aligned` or `gathered`.
- **Equation label:** `$$…$$ {#eq-name}` numbers a display equation; `[[#eq-name]]` refers to it and shows as "(3)", so write "Equation [[#eq-name]]". Labels start with `eq-` and are unique within a Work (no Node id may start with `eq-`). The same label may appear in more than one tier of its Node, for the same equation. Numbers run across the Work in Paper order, and within a Node by first appearance in Gist, Summary, then Full, so they never depend on what is open or printed. Unlabelled equations have no number. A reference is an Inline link: it never creates an Edge (ADR 0001).
- **Note:** `[^1]` marks a Note in the text, and a line `[^1]: text` at the end of the same tier (after one blank line) gives its text. Notes are numbered 1, 2, … in order of first use within each tier, and each is used once. They are allowed in a Summary, a Full tier or a Primer, never in a Gist, the abstract or a caption. A Note's text is one line of inline syntax: text, inline math, citations, Inline links and equation references, but no display math, lists or tables. The app shows a Note when the pointer is over its marker and pins it open on a click; the Linear version lists a Node's Notes after its printed tier. In LaTeX a Note is `\footnote{text}`.
