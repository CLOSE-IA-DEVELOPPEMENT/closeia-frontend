// Met à jour src/i18n/*.json à partir des textes français trouvés dans le code.
//   npm run i18n        ajoute les nouveaux textes (valeur vide) et retire les inutilisés
//   npm run i18n:check  ne modifie rien, échoue si un fichier n'est pas complet et à jour
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const check = process.argv.includes('--check');
const DICTIONARIES = 'src/i18n';
const STRING = String.raw`'((?:[^'\\]|\\.)*)'`;

/** Textes traduits dans une source : t('…'), '…' | transloco et (x ? '…' : '…') | transloco. */
function extract(source) {
  const texts = [...source.matchAll(new RegExp(String.raw`\b(?:t|translate)\(\s*${STRING}`, 'g'))].map(
    (m) => m[1],
  );
  for (const { index } of source.matchAll(/\|\s*transloco\b/g)) {
    const before = source.slice(0, index).trimEnd();
    if (before.endsWith("'")) {
      texts.push(before.match(new RegExp(`${STRING}$`))?.[1]);
    } else if (before.endsWith(')')) {
      let start = before.length - 1;
      for (let depth = 0; start >= 0; start--) {
        if (before[start] === ')') depth++;
        if (before[start] === '(' && --depth === 0) break;
      }
      const group = before.slice(start);
      texts.push(...[...group.matchAll(new RegExp(`[?:]\\s*${STRING}`, 'g'))].map((m) => m[1]));
    }
  }
  return texts.filter(Boolean).map((text) => text.replace(/\\(.)/g, '$1'));
}

const sources = readdirSync('src/app', { recursive: true })
  .map(String)
  .filter((file) => /\.(ts|html)$/.test(file) && !file.endsWith('.spec.ts'));
const texts = new Set(
  sources.flatMap((file) => extract(readFileSync(join('src/app', file), 'utf8'))),
);

let incomplete = false;
for (const file of readdirSync(DICTIONARIES).filter((name) => name.endsWith('.json'))) {
  const path = join(DICTIONARIES, file);
  const current = JSON.parse(readFileSync(path, 'utf8'));
  const added = [...texts].filter((text) => !(text in current));
  const removed = Object.keys(current).filter((text) => !texts.has(text));
  const untranslated = [...texts].filter((text) => !current[text]);

  console.log(`${file} : ${texts.size} textes, ${untranslated.length} à traduire`);
  for (const text of added) console.log(`  + ${text}`);
  for (const text of removed)
    console.log(`  - ${text}${current[text] ? `  (était : ${current[text]})` : ''}`);
  for (const text of untranslated) if (!added.includes(text)) console.log(`  ? ${text}`);

  if (check) {
    incomplete ||= added.length + removed.length + untranslated.length > 0;
  } else {
    const sorted = [...texts].sort((a, b) => a.localeCompare(b, 'fr'));
    const next = Object.fromEntries(sorted.map((text) => [text, current[text] ?? '']));
    writeFileSync(path, JSON.stringify(next, null, 2) + '\n');
  }
}
if (incomplete) process.exitCode = 1;
