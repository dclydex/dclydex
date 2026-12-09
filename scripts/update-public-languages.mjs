import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const start = '<!-- public-languages:start -->';
const end = '<!-- public-languages:end -->';

export function summarizePublicLanguages(repositories, username) {
  const counts = new Map();
  for (const repo of repositories) {
    if (repo.private !== false || (repo.visibility != null && repo.visibility !== 'public') || repo.archived || repo.fork) continue;
    if (repo.owner?.login?.toLowerCase() !== username.toLowerCase()) continue;
    if (repo.name?.toLowerCase() === username.toLowerCase()) continue;
    if (typeof repo.language !== 'string' || !repo.language.trim()) continue;
    counts.set(repo.language, (counts.get(repo.language) || 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([name]) => name);
}

export function replaceLanguages(readme, languages) {
  if (readme.split(start).length !== 2 || readme.split(end).length !== 2 || readme.indexOf(start) >= readme.indexOf(end)) {
    throw new Error('README language markers are missing, duplicated, or out of order.');
  }
  const escape = text => text.replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const content = languages.length
    ? 'Languages appearing in my public repositories:\n\n' + languages.map(language =>
      '<img alt="' + escape(language) + '" src="https://img.shields.io/badge/' +
      encodeURIComponent(language).replace(/-/g, '--') +
      '-292039?style=flat&amp;labelColor=292039&amp;color=a78bfa" />'
    ).join(' ')
    : 'New experiments, one commit at a time.';
  return readme.slice(0, readme.indexOf(start) + start.length) + '\n' + content + '\n' + readme.slice(readme.indexOf(end));
}

export async function fetchPublicRepositories(username, fetcher = fetch) {
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(username)) throw new Error('Invalid GitHub username.');
  const repos = [];
  for (let page = 1; page <= 100; page++) {
    // An unauthenticated public endpoint: no token or private-repository data.
    const response = await fetcher('https://api.github.com/users/' + encodeURIComponent(username) + '/repos?type=owner&per_page=100&page=' + page, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'public-profile-language-summary' },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error('Public repository request failed (' + response.status + '); README was not changed.');
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error('Unexpected repository response.');
    repos.push(...batch);
    if (batch.length < 100) return repos;
  }
  throw new Error('Pagination limit reached; README was not changed.');
}

export async function update(username) {
  const repositories = await fetchPublicRepositories(username);
  const readmePath = path.join(root, 'README.md');
  const old = await readFile(readmePath, 'utf8');
  const updated = replaceLanguages(old, summarizePublicLanguages(repositories, username));
  if (updated !== old) {
    await writeFile(readmePath, updated);
    console.log('Updated public language summary.');
  } else console.log('Public language summary is unchanged.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const username = process.env.PROFILE_USERNAME || process.env.GITHUB_REPOSITORY_OWNER;
  if (!username) throw new Error('Set PROFILE_USERNAME or GITHUB_REPOSITORY_OWNER.');
  await update(username);
}
