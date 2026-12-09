import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, copyFile, writeFile, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repository = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const start = '<!-- public-languages:start -->';
const end = '<!-- public-languages:end -->';

async function runChecker(readme) {
  const fixture = await mkdtemp(path.join(tmpdir(), 'profile-check-fixture-'));
  try {
    for (const file of ['scripts/check-profile.mjs', 'scripts/update-public-languages.mjs', 'assets/banner.svg', 'assets/footer.svg']) {
      const target = path.join(fixture, file);
      await mkdir(path.dirname(target), { recursive: true });
      await copyFile(path.join(repository, file), target);
    }
    await writeFile(path.join(fixture, 'README.md'), readme);
    return spawnSync(process.execPath, [path.join(fixture, 'scripts/check-profile.mjs')], { encoding: 'utf8', windowsHide: true, timeout: 10000 });
  } finally {
    assert.ok(path.resolve(fixture).startsWith(path.resolve(tmpdir()) + path.sep));
    assert.ok(path.basename(fixture).startsWith('profile-check-fixture-'));
    await rm(fixture, { recursive: true, force: true });
  }
}

test('profile checker accepts a valid README and local artwork', async () => {
  const result = await runChecker('# Profile\n' + start + '\nLanguages\n' + end + '\n<img src="./assets/banner.svg" />');
  assert.equal(result.status, 0, result.stderr);
});

test('profile checker rejects reversed markers before the scheduled updater can fail', async () => {
  const result = await runChecker('# Profile\n' + end + '\nLanguages\n' + start);
  assert.notEqual(result.status, 0, 'Reversed README markers unexpectedly passed CI.');
  assert.match(result.stderr, /markers.*out of order/i);
});
