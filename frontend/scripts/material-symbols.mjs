// Builds the Material Symbols Outlined icon fonts used by <Icon>.
//
// Scans src/ for quoted strings that are Material Symbols names, asks Google Fonts for
// TTF subsets containing only those icons (outlined FILL 0 and filled FILL 1, weight 400,
// optical size 24), and writes the name → codepoint map that types IconName. Google's FILL 1
// subset drops some alias codepoints, so the icons the filled font can draw are listed too.
//
// Run after using a new icon name: `npm run icons`.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import opentype from 'opentype.js';

const root = path.resolve(import.meta.dirname, '..');
const CODEPOINTS_URL =
  'https://raw.githubusercontent.com/google/material-design-icons/master/variablefont/MaterialSymbolsOutlined%5BFILL%2CGRAD%2Copsz%2Cwght%5D.codepoints';
const variants = [
  { key: 'outlined', fill: 0, file: 'assets/fonts/MaterialSymbolsOutlined.ttf' },
  { key: 'filled', fill: 1, file: 'assets/fonts/MaterialSymbolsOutlinedFilled.ttf' },
];

async function fetchOk(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText} for ${url}`);
  return response;
}

async function sourceFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return sourceFiles(full);
      return /\.(tsx?|jsx?)$/.test(entry.name) ? [full] : [];
    }),
  );
  return files.flat();
}

const codepoints = new Map(
  (await (await fetchOk(CODEPOINTS_URL)).text())
    .trim()
    .split('\n')
    .map((line) => line.split(' ')),
);

const used = new Set();
for (const file of await sourceFiles(path.join(root, 'src'))) {
  const text = await readFile(file, 'utf8');
  for (const [, name] of text.matchAll(/['"]([a-z0-9_]+)['"]/g)) {
    if (codepoints.has(name)) used.add(name);
  }
}
const names = [...used].sort();

const glyphMap = Object.fromEntries(names.map((name) => [name, parseInt(codepoints.get(name), 16)]));
const coverage = {};

await mkdir(path.join(root, 'assets/fonts'), { recursive: true });
for (const { key, fill, file } of variants) {
  const cssUrl =
    'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,' +
    `${fill},0&icon_names=${names.join(',')}`;
  // Without a browser user agent Google Fonts serves TrueType, which iOS and Android can load.
  const css = await (await fetchOk(cssUrl)).text();
  const fontUrl = css.match(/src: url\(([^)]+)\)/)?.[1];
  if (!fontUrl) throw new Error(`No font URL in Google Fonts response:\n${css}`);
  const font = Buffer.from(await (await fetchOk(fontUrl)).arrayBuffer());
  await writeFile(path.join(root, file), font);
  const cmap = opentype.parse(font.buffer.slice(font.byteOffset, font.byteOffset + font.length)).tables.cmap.glyphIndexMap;
  coverage[key] = names.filter((name) => glyphMap[name] in cmap);
  console.log(`${file}: ${(font.length / 1024).toFixed(1)} KB, ${coverage[key].length}/${names.length} icons`);
}

const missing = names.filter((name) => !coverage.outlined.includes(name));
if (missing.length) throw new Error(`Outlined font lacks codepoints for: ${missing.join(', ')}`);

await writeFile(
  path.join(root, 'src/components/ui/material-symbols.json'),
  `${JSON.stringify({ glyphs: glyphMap, filled: coverage.filled }, null, 2)}\n`,
);
console.log(`${names.length} icons: ${names.join(' ')}`);
console.log(`No filled glyph (drawn outlined): ${names.filter((n) => !coverage.filled.includes(n)).join(' ')}`);
