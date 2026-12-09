import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizePublicLanguages, replaceLanguages, fetchPublicRepositories } from '../scripts/update-public-languages.mjs';

const publicRepo = (language, extra = {}) => ({
  name: 'example', language, private: false, visibility: 'public',
  owner: { login: 'example-user' }, ...extra,
});
const template = 'Intro\n<!-- public-languages:start -->\nold\n<!-- public-languages:end -->\nFooter';

test('only explicitly public repositories owned by this account contribute languages', () => {
  assert.deepEqual(summarizePublicLanguages([
    publicRepo('JavaScript'),
    publicRepo('SecretLanguage', { private: true }),
    publicRepo('UnknownVisibility', { private: undefined }),
    publicRepo('InternalLanguage', { visibility: 'internal' }),
    publicRepo('SomeoneElse', { owner: { login: 'another-user' } }),
  ], 'example-user'), ['JavaScript']);
});

test('forks, archived repositories, and the profile repository are excluded', () => {
  assert.deepEqual(summarizePublicLanguages([
    publicRepo('TypeScript'), publicRepo('Fork', { fork: true }),
    publicRepo('Archived', { archived: true }),
    publicRepo('Profile', { name: 'example-user' }),
  ], 'EXAMPLE-USER'), ['TypeScript']);
});

test('language order is stable and limited to five entries', () => {
  const data = ['TypeScript', 'TypeScript', 'Python', 'Go', 'Rust', 'C', 'Java', 'Ruby'].map(name => publicRepo(name));
  assert.deepEqual(summarizePublicLanguages(data, 'example-user'), ['TypeScript', 'C', 'Go', 'Java', 'Python']);
});

test('repeat updates are idempotent and preserve surrounding README content', () => {
  const once = replaceLanguages(template, ['TypeScript']);
  assert.equal(replaceLanguages(once, ['TypeScript']), once);
  assert.ok(once.startsWith('Intro\n'));
  assert.ok(once.endsWith('\nFooter'));
  assert.ok(!replaceLanguages(template, []).includes('old'));
});

test('missing, duplicate, and out-of-order markers fail before editing', () => {
  assert.throws(() => replaceLanguages('missing', []));
  assert.throws(() => replaceLanguages(template + '<!-- public-languages:start -->', []));
  assert.throws(() => replaceLanguages('<!-- public-languages:end --><!-- public-languages:start -->', []));
});

test('language labels are escaped before being inserted into HTML', () => {
  const output = replaceLanguages(template, ['"><script>alert(1)</script>']);
  assert.ok(!output.includes('<script>'));
  assert.ok(output.includes('&lt;script&gt;'));
});

test('lookup paginates over the public endpoint and sends no authorization header', async () => {
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => calls.length === 1 ? Array.from({ length: 100 }, () => publicRepo('Go')) : [publicRepo('Python')] };
  };
  assert.equal((await fetchPublicRepositories('example-user', fetcher)).length, 101);
  assert.equal(calls.length, 2);
  assert.ok(calls[1].url.endsWith('page=2'));
  assert.ok(calls.every(call => !Object.keys(call.options.headers).some(key => key.toLowerCase() === 'authorization')));
});

test('a failed later page aborts instead of publishing a partial result', async () => {
  let requests = 0;
  await assert.rejects(fetchPublicRepositories('example-user', async () => {
    requests++;
    return requests === 1 ? { ok: true, json: async () => Array.from({ length: 100 }, () => publicRepo('Go')) } : { ok: false, status: 403 };
  }), /403/);
});

test('invalid usernames never trigger a network request', async () => {
  await assert.rejects(fetchPublicRepositories('../invalid', () => { throw new Error('Unexpected request'); }), /Invalid/);
});
