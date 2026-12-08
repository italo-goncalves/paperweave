// Notation report: for every display equation of a Work, the meanings a Reader sees on hover
// (from the Node's own notation or the Work's table) and the symbols no entry explains.
// Uses src/symbols.ts, the app's own matching.
//
// Usage: node --no-warnings scripts/notation_check.mjs works/<id> [--gaps] [--strict]
//   --gaps    list only the equations with unexplained symbols
//   --strict  exit 1 if any symbol is unexplained (for Works written in PaperWeave)
// Needs Node 23.6 or later.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import yaml from "js-yaml";
import { compileNotation, symbolsIn, unexplained } from "../src/symbols.ts";

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith("--"));
if (!dir) {
  console.error("usage: node --no-warnings scripts/notation_check.mjs works/<id> [--gaps] [--strict]");
  process.exit(2);
}
const gapsOnly = args.includes("--gaps");

const table = existsSync(`${dir}/notation.yaml`) ? (yaml.load(readFileSync(`${dir}/notation.yaml`, "utf8")) ?? []) : [];
const work = compileNotation(table);

let equations = 0;
let withGaps = 0;
const missing = new Map(); // symbol → number of equations
for (const file of readdirSync(`${dir}/nodes`).sort()) {
  const text = readFileSync(`${dir}/nodes/${file}`, "utf8").replace(/\r\n/g, "\n");
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) continue;
  const meta = yaml.load(m[1]);
  const notation = meta.notation?.length ? compileNotation(table, meta.notation) : work;
  // The same equation may appear in several tiers of its Node; report it once.
  const seen = new Set();
  for (const eq of m[2].matchAll(/\$\$([\s\S]+?)\$\$(?:[ \t]*\{#(eq-[a-z0-9-]+)\})?/g)) {
    const tex = eq[1].trim();
    if (seen.has(tex)) continue;
    seen.add(tex);
    equations++;
    const gaps = unexplained(tex, notation);
    if (gaps.length) withGaps++;
    gaps.forEach((g) => missing.set(g, (missing.get(g) ?? 0) + 1));
    if (gapsOnly && !gaps.length) continue;
    console.log(`\n${meta.id}${eq[2] ? ` {#${eq[2]}}` : ""}: ${tex.replace(/\s+/g, " ")}`);
    for (const i of symbolsIn(tex, notation)) {
      const e = notation.entries[i];
      console.log(`  ${e.from === "node" ? "node" : "work"}  ${e.tex}  ${e.meaning}`);
    }
    if (gaps.length) console.log(`  no entry: ${gaps.join("  ")}`);
  }
}

const common = [...missing].sort((a, b) => b[1] - a[1]).map(([s, n]) => `${s}×${n}`);
console.log(`\n${equations} display equations; ${withGaps} with symbols no entry explains${common.length ? `: ${common.join(" ")}` : ""}`);
if (args.includes("--strict") && withGaps) process.exit(1);
