import { expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import inventory from '../../../../../docs/migration-inventory/secdev-guide.json';
import { verifySourceArchive } from './fidelity-helpers';

for (const ext of ['html', 'md'] as const) {
  const filename = `Software-security-complete-guide-2026-11.${ext}`;
  const original = resolve(import.meta.dir, '../../../../../', filename);
  const archived = resolve(import.meta.dir, '../../../../../archive/security-guides', filename);

  test(`root ${ext} original is archived instead of left behind`, () => expect(existsSync(original)).toBe(false));

  test.skipIf(!existsSync(original) && !existsSync(archived))(`archived ${ext} retains original bytes independently`, () => {
    expect(existsSync(archived)).toBe(true);
    expect(createHash('sha256').update(readFileSync(archived)).digest('hex')).toBe(inventory.originals[ext]);
  });
}

test('comparison helper uses only the content-category archive after migration', () => {
  const helper = readFileSync(new URL('./fidelity-helpers.ts', import.meta.url), 'utf8');
  expect(helper).toContain('archive/security-guides/Software-security-complete-guide-2026-11.html');
  expect(helper).not.toContain("'../../../../../Software-security-complete-guide-2026-11.html'");
});

test('fidelity consumers verify archive SHA-256 bytes before evaluating or loading markup', () => {
  expect(() => verifySourceArchive(Buffer.from('<html>tampered</html>', 'utf8'))).toThrow(/digest mismatch/i);
  const sample = Buffer.from('<html>verified</html>', 'utf8');
  const sampleSha = createHash('sha256').update(sample).digest('hex');
  expect(verifySourceArchive(sample, sampleSha)).toBe('<html>verified</html>');

  const helper = readFileSync(new URL('./fidelity-helpers.ts', import.meta.url), 'utf8');
  const verifyIndex = helper.indexOf('verifySourceArchive(readFileSync(sourcePath))');
  const evalIndex = helper.indexOf("Function('window'");
  expect(verifyIndex).toBeGreaterThan(-1);
  expect(evalIndex).toBeGreaterThan(verifyIndex);

  const browserHarness = readFileSync(new URL('./runtime.browser.mjs', import.meta.url), 'utf8');
  const harnessDigestIndex = browserHarness.indexOf('inventory.originals.html');
  const setContentIndex = browserHarness.indexOf('source.setContent(');
  expect(harnessDigestIndex).toBeGreaterThan(-1);
  expect(setContentIndex).toBeGreaterThan(harnessDigestIndex);
});
