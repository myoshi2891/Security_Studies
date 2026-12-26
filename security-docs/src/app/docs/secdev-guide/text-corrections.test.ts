import { expect, test } from 'bun:test';
import { applyTextCorrections, inventory, renderedPage, sourceHtml, sourceTest } from './fidelity-helpers';

const replacements = inventory.textCorrections.flatMap(c => c.replacements);
const text = (el: Element) => el.textContent!.replace(/\s+/g, ' ').trim();

// 原本の本文から意図して変えた箇所だけを、原本の有無に関わらず検証する
test('Step 3 limits script approval to registry dependencies and fails closed on remaining Git dependencies', async () => {
  const section = (await renderedPage()).getElementById('s31')!;
  const commands = [...section.querySelectorAll('pre code')].flatMap(el => el.textContent!.split('\n'));
  expect(commands).toContain('npm ci --strict-allow-scripts --allow-git=none');
  expect(commands).not.toContain('npm ci --strict-allow-scripts');
  expect(text(section)).toContain('レビュー済みのレジストリ依存だけを');
  expect(text(section)).toContain('明示的に拒否するレジストリ依存は allowScripts で false にします');
});

test('Step 3 tells readers to remove or isolate denied Git dependencies before the install command', async () => {
  const section = (await renderedPage()).getElementById('s31')!;
  const guidance = [...section.querySelectorAll('p')].find(p => text(p).startsWith('Git 依存は、'))!;
  expect(guidance).toBeDefined();
  for (const phrase of [
    'package.json と lockfile から削除するか、別プロジェクトや隔離環境へ移します',
    'npm uninstall --ignore-scripts で外します',
    '--allow-git=root',
    '承認ポリシー（allowScripts や .npmrc）とビルド入力（依存関係・lockfile・ビルドスクリプト）をレビュー',
    'その Git 依存自身のポリシーで決まります',
  ]) {
    expect(text(guidance)).toContain(phrase);
  }
  expect(guidance.nextElementSibling!.textContent).toContain('npm ci --strict-allow-scripts --allow-git=none');
});

test('a correction that does not match the source exactly once is rejected', () => {
  expect(() => applyTextCorrections('')).toThrow(/exactly once/);
  const twice = replacements.map(r => r.from).join('') + replacements[0].from;
  expect(() => applyTextCorrections(twice)).toThrow(/exactly once/);
});

sourceTest('each corrected passage occurs exactly once in the archived original', () => {
  for (const { from } of replacements) expect(sourceHtml.split(from)).toHaveLength(2);
});
