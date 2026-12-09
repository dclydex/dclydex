import { readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readme = await readFile(path.join(root, 'README.md'), 'utf8');
if (/\{\{[A-Z_]+\}\}/.test(readme)) throw new Error('Unresolved template value in README.');
for (const marker of ['<!-- public-languages:start -->', '<!-- public-languages:end -->']) {
  if (readme.split(marker).length !== 2) throw new Error('Expected exactly one ' + marker);
}
const targets = [
  ...[...readme.matchAll(/\]\(([^\s)]+)\)/g)].map(match => match[1]),
  ...[...readme.matchAll(/\bsrc="([^"]+)"/g)].map(match => match[1]),
];
for (const target of targets) {
  if (/^(?:https?:|mailto:|#)/.test(target)) continue;
  const resolved = path.resolve(root, decodeURIComponent(target.split('#')[0]));
  if (!resolved.startsWith(root + path.sep)) throw new Error('Link escapes repository: ' + target);
  await access(resolved);
}
for (const name of ['banner.svg', 'footer.svg']) {
  const svg = await readFile(path.join(root, 'assets', name), 'utf8');
  if (!svg.includes('<svg ') || !svg.includes('</svg>') || !svg.includes('<title')) throw new Error('Invalid or inaccessible SVG: ' + name);
  if (/<script\b|<foreignObject\b|\bonload\s*=|(?:href|src)=["']https?:/i.test(svg)) throw new Error('Active or remote content in SVG.');
}
console.log('Profile checks passed: template values, local links, and static SVG assets.');
