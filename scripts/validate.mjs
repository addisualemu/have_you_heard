// Checks the question tree and every language file.
// Run from the project folder:  node scripts/validate.mjs
import { readFileSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(new URL("../" + p, import.meta.url), "utf8"));
const tree = read("content/tree.json");
const registry = read("locales/languages.json");
const errors = [];
const warnings = [];

// ---- tree structure ----
const reached = new Set();
const usedEndings = new Set();
(function walk(id, depth) {
  if (!tree.nodes[id]) return errors.push(`Tree: node "${id}" does not exist`);
  if (reached.has(id)) return;
  reached.add(id);
  const opts = tree.nodes[id].options || [];
  if (opts.length < 2) warnings.push(`Tree: node "${id}" has fewer than 2 options`);
  if (opts.length > 5) warnings.push(`Tree: node "${id}" has ${opts.length} options (5+ is crowded on phones)`);
  for (const o of opts) {
    if (!!o.next === !!o.end) errors.push(`Tree: option "${id}.${o.id}" needs exactly one of "next" or "end"`);
    if (o.next) walk(o.next, depth + 1);
    if (o.end) {
      if (!tree.endings[o.end]) errors.push(`Tree: option "${id}.${o.id}" points to missing ending "${o.end}"`);
      usedEndings.add(o.end);
    }
  }
})(tree.start, 1);
for (const id of Object.keys(tree.nodes)) if (!reached.has(id)) warnings.push(`Tree: node "${id}" can never be reached`);
for (const id of Object.keys(tree.endings)) if (!usedEndings.has(id)) warnings.push(`Tree: ending "${id}" is never used`);

const TYPES = ["letter", "read", "story", "video", "cards", "timeline", "mythfact", "compare", "reflection"];
for (const [id, e] of Object.entries(tree.endings)) {
  if (!TYPES.includes(e.type)) errors.push(`Tree: ending "${id}" has unknown type "${e.type}"`);
}

// ---- languages ----
const base = read(`locales/${registry.default}.json`);

// Every question and option must have text in the default language.
for (const [id, node] of Object.entries(tree.nodes)) {
  if (!base.nodes?.[id]?.question) errors.push(`${registry.default}: missing nodes.${id}.question`);
  for (const o of node.options) if (!base.nodes?.[id]?.options?.[o.id]) errors.push(`${registry.default}: missing nodes.${id}.options.${o.id}`);
}
for (const id of Object.keys(tree.endings)) {
  const d = base.endings?.[id];
  if (!d) { errors.push(`${registry.default}: missing endings.${id}`); continue; }
  if (!d.title) errors.push(`${registry.default}: endings.${id} has no title`);
  if (!d.verse?.text) warnings.push(`${registry.default}: endings.${id} has no verse`);
}

// Compare every other language with the default, key by key.
function compare(a, b, path, code, missing) {
  if (Array.isArray(a)) {
    if (!Array.isArray(b)) return missing.push(path);
    if (a.length !== b.length) warnings.push(`${code}: ${path} has ${b.length} items, ${registry.default} has ${a.length}`);
    a.forEach((v, i) => b[i] !== undefined && compare(v, b[i], `${path}[${i}]`, code, missing));
    return;
  }
  if (a && typeof a === "object") {
    if (!b || typeof b !== "object") return missing.push(path);
    for (const k of Object.keys(a)) {
      if (!(k in b)) missing.push(path ? `${path}.${k}` : k);
      else compare(a[k], b[k], path ? `${path}.${k}` : k, code, missing);
    }
  }
}

for (const lang of registry.languages) {
  if (lang.code === registry.default) continue;
  let loc;
  try { loc = read(`locales/${lang.code}.json`); }
  catch (e) { errors.push(`${lang.code}: cannot read locales/${lang.code}.json (${e.message})`); continue; }
  const missing = [];
  compare(base, loc, "", lang.code, missing);
  if (missing.length) {
    warnings.push(`${lang.code}: ${missing.length} text(s) not translated yet (English will be shown):\n    - ` + missing.join("\n    - "));
  }
}

// ---- report ----
for (const w of warnings) console.log("⚠️  " + w);
for (const e of errors) console.log("❌ " + e);
console.log(`\nNodes: ${reached.size} · Endings: ${usedEndings.size} · Languages: ${registry.languages.map((l) => l.code).join(", ")}`);
if (errors.length) { console.log(`\n${errors.length} error(s).`); process.exit(1); }
console.log("✅ All good.");
