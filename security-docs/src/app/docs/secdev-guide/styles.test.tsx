import { expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { readFileSync } from 'node:fs';
import postcss from 'postcss';
import { sourceTest, sourceCss, sourceDocument, renderedPage, scope } from './fidelity-helpers';

const css = () =>
  ['../../globals.css', '../docs-layout.css', './secdev-guide.css']
    .map(f => readFileSync(new URL(f, import.meta.url), 'utf8'))
    .join('\n')
    .replace(/@import[^;]+;/g, '');

const norm = (v: string, p: string) =>
  p === 'text-transform' && (!v || v === 'none')
    ? 'none'
    : p === 'font-weight'
      ? ({ normal: '400', bold: '700' }[v] ?? v)
      : p === 'letter-spacing' && (!v || v === 'normal')
        ? '0px'
        : !v && p === 'box-shadow'
          ? 'none'
          : !v && p === 'background-color'
            ? 'transparent'
            : !v && /^(margin|padding|border)/.test(p)
              ? '0px'
              : v.replace(/(-?[\d.]+)rem/g, (_, n) => Number(n) * 16 + 'px').replace(/["']/g, '');

const sourceStyle = () => {
  const tree = sourceCss.clone();
  tree.walkDecls('list-style', d => {
    if (['none', 'disc', 'decimal'].includes(d.value)) d.cloneAfter({ prop: 'list-style-type' });
  });
  return tree.toString();
};

export async function compareCascade(width: number, theme: string, selectors: string[]) {
  const actual = new Window({ settings: { device: { prefersColorScheme: theme } } });
  const original = new Window({ settings: { device: { prefersColorScheme: theme } } });
  try {
    for (const w of [actual, original]) {
      w.happyDOM.setWindowSize({ width, height: 900 });
      w.document.documentElement.className = theme;
      expect(w.matchMedia('(prefers-color-scheme: dark)').matches).toBe(theme === 'dark');
    }
    const resolveClamp = (styleText: string) =>
      styleText.replace(
        /clamp\(([-\d.]+)rem,\s*([-\d.]+)vw,\s*([-\d.]+)rem\)/g,
        (_, min, vw, max) => Math.max(Number(min) * 16, Math.min((Number(vw) * width) / 100, Number(max) * 16)) + 'px',
      );
    original.document.head.innerHTML =
      '<style>pre{font-family:monospace}h1,h2,h3,h4{font-weight:bold;letter-spacing:0px}ul{list-style-type:disc}ol{list-style-type:decimal}' +
      readFileSync(new URL('../../../../node_modules/highlight.js/styles/github.css', import.meta.url), 'utf8') +
      resolveClamp(sourceStyle()) +
      '</style>';
    original.document.body.innerHTML = sourceDocument.body.innerHTML;
    for (const code of original.document.querySelectorAll('pre code')) code.classList.add('hljs');
    actual.document.head.innerHTML = '<style>ul,ol{list-style-type:none}button,input{font:inherit}' + resolveClamp(css()) + '</style>';
    actual.document.body.innerHTML =
      '<main class="docs-main"><article class="prose docs-article">' + (await renderedPage()).body.innerHTML + '</article></main>';
    const errors = new Set<string>();
    for (const selector of selectors) {
      const a = [...actual.document.querySelectorAll(selector)].filter(e => !e.closest('.diagram'));
      const o = [...original.document.querySelectorAll(selector.replaceAll('.guide-content', 'main'))].filter(
        e => !e.closest('.diagram'),
      );
      expect(a.length, selector).toBe(o.length);
      for (let i = 0; i < a.length; i++) {
        const as = actual.getComputedStyle(a[i]);
        const os = original.getComputedStyle(o[i]);
        for (const p of [
          'font-family',
          'font-size',
          'font-weight',
          'letter-spacing',
          'line-height',
          'color',
          'background-color',
          'margin-top',
          'margin-bottom',
          'padding-top',
          'padding-left',
          'padding-right',
          'padding-bottom',
          'border-top-width',
          'border-bottom-width',
          'border-left-width',
          'list-style-type',
          'display',
          'text-transform',
          'text-decoration-line',
          'box-shadow',
        ]) {
          const av = norm(as.getPropertyValue(p), p);
          const ov = norm(os.getPropertyValue(p), p);
          if (av !== ov) errors.add(`${selector} [${i}:${a[i].tagName}.${a[i].className}] ${p} expected ${ov} received ${av}`);
        }
      }
    }
    expect([...errors]).toEqual([]);
  } finally {
    await actual.happyDOM.close();
    await original.happyDOM.close();
  }
}

for (const width of [375, 768, 1024, 1025, 1440]) {
  for (const theme of ['light', 'dark']) {
    sourceTest(
      `all original typography, 1273 cells, custom bullets, circled counters and 30 checks at ${width}px ${theme}`,
      () =>
        compareCascade(width, theme, [
          'h1,h2,h3',
          'th,td',
          '.guide-content p',
          '.guide-content ul,.guide-content ol,.guide-content li',
          'code,strong,em',
          '.hero,.eyebrow',
          '.brand,.brand-name,.brand-sub',
          '#nav a',
          '.callout,.callout-title,.callout-body',
          '.checklist label,.ck-n,.ck-text',
          '.footer',
          'pre',
        ]),
      30000,
    );
  }
}

test('custom round dots, ordered counters, checklist counters and hidden TOC dots survive without originals', () => {
  const tree = postcss.parse(readFileSync(new URL('./secdev-guide.css', import.meta.url), 'utf8'));
  const val = (s: string, p: string) => {
    const a: string[] = [];
    tree.walkRules(s, r => r.walkDecls(p, d => { a.push(d.value); }));
    return a;
  };
  expect(val(scope + ' ul>li::before', 'width').concat(val(scope + ' ul > li::before', 'width'))).toContain('7px');
  expect(val(scope + ' ul>li::before', 'border-radius').concat(val(scope + ' ul > li::before', 'border-radius'))).toContain('50%');
  expect(val(scope + ' ol', 'counter-reset')).toContain('n');
  expect(val(scope + ' ol>li', 'counter-increment').concat(val(scope + ' ol > li', 'counter-increment'))).toContain('n');
  expect(val(scope + ' ol>li::before', 'content').concat(val(scope + ' ol > li::before', 'content'))).toContain('counter(n)');
  expect(val(scope + ' ol>li::before', 'line-height').concat(val(scope + ' ol > li::before', 'line-height'))).toContain('28px');
  expect(val(scope + ' ul.checklist', 'counter-reset')).toContain('c');
  expect(val(scope + ' .ck-n::before', 'counter-increment')).toContain('c');
  expect(val(scope + ' .ck-n::before', 'content')).toContain('counter(c)');
  expect(val(scope + ' .sidebar nav li::before', 'content')).toContain('none');
  expect(val(scope + ' ul.checklist>li::before', 'content').concat(val(scope + ' ul.checklist > li::before', 'content'))).toContain('none');
  tree.walkRules(r => {
    for (const s of r.selector.split(',')) {
      expect(s.trim()).toMatch(/^(?:\.secdev-guide\.secdev-guide|\.docs-main:has\(\.secdev-guide\)|html:has\(\.secdev-guide\))/);
    }
  });
  expect(val(scope + ' .diagram', 'display').at(-1)).toBe('block');
  expect(val(scope + ' .diagram svg', 'max-width').at(-1)).toBe('none');
});

test('original GitHub syntax colors and a bundled serif font remain available locally', () => {
  const tree = postcss.parse(readFileSync(new URL('./secdev-guide.css', import.meta.url), 'utf8'));
  const found: string[] = [];
  tree.walkRules(r => {
    if (r.selector.split(',').map(s => s.trim()).includes(scope + ' .hljs-comment')) {
      r.walkDecls('color', d => { found.push(d.value); });
    }
  });
  expect(found).toContain('#6a737d');
  const faces: string[] = [];
  tree.walkAtRules('font-face', r => r.walkDecls('font-family', d => { faces.push(d.value); }));
  expect(faces).toContain("'Source Serif 4'");
});

test('closed mobile TOC is hidden from focus while open and desktop sidebars stay visible', async () => {
  const w = new Window();
  try {
    w.document.head.innerHTML = '<style>' + css() + '</style>';
    w.document.body.innerHTML = '<div class="secdev-guide secdev-guide"><aside class="sidebar"><a href="#s1">link</a></aside></div>';
    const sidebar = w.document.querySelector('.sidebar')!;
    for (const width of [375, 1024]) {
      w.happyDOM.setWindowSize({ width, height: 900 });
      expect(w.getComputedStyle(sidebar).visibility).toBe('hidden');
      sidebar.classList.add('open');
      expect(w.getComputedStyle(sidebar).visibility || 'visible').toBe('visible');
      sidebar.classList.remove('open');
    }
    w.happyDOM.setWindowSize({ width: 1025, height: 900 });
    expect(w.getComputedStyle(sidebar).visibility || 'visible').toBe('visible');
  } finally {
    await w.happyDOM.close();
  }
});

test('mobile TOC drawer stacks above its backdrop but below the shared header that hosts the search modal', async () => {
  const w = new Window();
  try {
    w.document.head.innerHTML = '<style>' + css() + '</style>';
    w.document.body.innerHTML =
      '<header class="docs-header"></header><div class="secdev-guide secdev-guide"><aside class="sidebar open"></aside><div class="backdrop show"></div></div>';
    const layer = (selector: string) => Number(w.getComputedStyle(w.document.querySelector(selector)!).zIndex);
    for (const width of [375, 1024]) {
      w.happyDOM.setWindowSize({ width, height: 900 });
      expect(layer('.sidebar'), `${width}px above backdrop`).toBeGreaterThan(layer('.backdrop'));
      expect(layer('.sidebar'), `${width}px below header`).toBeLessThan(layer('.docs-header'));
    }
  } finally {
    await w.happyDOM.close();
  }
});
