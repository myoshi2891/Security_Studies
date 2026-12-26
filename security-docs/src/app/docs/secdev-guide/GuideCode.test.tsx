import { expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';

// Use a fresh process: prior imports can already have populated the shared registry.
test('loading secdev-guide syntax highlighting leaves other guides shared language registry unchanged and highlights all 5 languages', () => {
  const probe = spawnSync(
    process.execPath,
    [
      '--eval',
      `
    const shared = (await import('highlight.js/lib/core')).default;
    const before = shared.listLanguages().sort();
    const { GuideCode } = await import('./GuideCode.tsx');
    const { createElement } = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    const samples = [
      ['language-typescript', 'const order = await db.orders.findOne({ id: 1 });'],
      ['language-python', 'def check(x):\\n    return x is not None'],
      ['language-bash', '# CI ビルド\\nnpm ci --ignore-scripts'],
      ['language-json', '{"minimumReleaseAge": 1440}'],
      ['language-yaml', 'permissions:\\n  contents: read'],
    ];
    const results = samples.map(([className, source]) => ({
      className,
      source,
      markup: renderToStaticMarkup(createElement(GuideCode, { source, className })),
    }));
    console.log(JSON.stringify({ before, after: shared.listLanguages().sort(), results }));
  `,
    ],
    { cwd: import.meta.dir, encoding: 'utf8', timeout: 10000 },
  );
  expect(probe.error).toBeUndefined();
  expect(probe.status, probe.stderr).toBe(0);
  const { before, after, results } = JSON.parse(probe.stdout) as {
    before: string[];
    after: string[];
    results: { className: string; source: string; markup: string }[];
  };
  expect(after).toEqual(before);
  for (const { className, source, markup } of results) {
    const code = new DOMParser().parseFromString(markup, 'text/html').querySelector('code')!;
    expect(code.classList.contains(className)).toBe(true);
    expect(code.classList.contains('hljs')).toBe(true);
    expect(code.textContent).toBe(source);
    expect(code.querySelector('span[class^="hljs-"]')).not.toBeNull();
  }
});
