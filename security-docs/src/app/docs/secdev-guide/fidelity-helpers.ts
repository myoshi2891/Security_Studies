import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { evaluate } from '@mdx-js/mdx';
import * as runtime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import remarkFrontmatter from 'remark-frontmatter';
import remarkMdxFrontmatter from 'remark-mdx-frontmatter';
import remarkGfm from 'remark-gfm';
import postcss from 'postcss';
import { expect, test } from 'bun:test';
import inventory from '../../../../../docs/migration-inventory/secdev-guide.json';

const sourcePath = resolve(import.meta.dir, '../../../../../archive/security-guides/Software-security-complete-guide-2026-11.html');
// 原本HTMLを遅延読み込みする。原本のないCIでは原本依存テストだけをスキップする。
export const hasSource = existsSync(sourcePath);
export let sourceHtml = '';
export let sourceDocument: Document;
export let definitions: Map<string, string>;
export let sourceCss: postcss.Root;

/** Verify archived HTML bytes against the fixed inventory digest before parsing or evaluating any content. */
export function verifySourceArchive(raw: Buffer, expectedSha256 = inventory.originals.html): string {
  const actualSha256 = createHash('sha256').update(raw).digest('hex');
  if (actualSha256 !== expectedSha256) {
    throw new Error(`Archived HTML digest mismatch: expected ${expectedSha256}, got ${actualSha256}`);
  }
  return raw.toString('utf8');
}

/** 原本の本文に対する許容訂正（台帳の textCorrections）を適用する。原本に1回だけ現れない訂正は拒否する */
export function applyTextCorrections(html: string): string {
  return inventory.textCorrections
    .flatMap(c => c.replacements)
    .reduce((result, { from, to }) => {
      if (result.split(from).length !== 2) throw new Error(`Text correction must match exactly once: ${from}`);
      return result.replace(from, () => to);
    }, html);
}

function loadSource() {
  if (sourceHtml) return;
  sourceHtml = verifySourceArchive(readFileSync(sourcePath));
  sourceDocument = new DOMParser().parseFromString(
    applyTextCorrections(sourceHtml).replace(/<head>[\s\S]*?<\/head>/, '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ''),
    'text/html',
  );
  definitions = new Map(
    Object.entries(
      Function('window', sourceHtml.match(/window\.DIAGRAMS\s*=\s*(\{[\s\S]*?\n\});/)![0] + 'return window.DIAGRAMS;')({}) as Record<
        string,
        string
      >,
    ),
  );
  sourceCss = postcss.parse(sourceHtml.match(/<style>([\s\S]*?)<\/style>/)![1]);
}

/** 原本に依存するテスト。原本がない環境（CI）ではスキップし、原本非依存のテストは常に実行する */
export function sourceTest(name: string, fn: () => void | Promise<unknown>, timeout?: number) {
  test.skipIf(!hasSource)(
    name,
    () => {
      loadSource();
      return fn();
    },
    timeout,
  );
}

export const scope = '.secdev-guide.secdev-guide';

/** Compare every source node and attribute; only icons and runtime diagram markup have explicit adapters. */
export function canonical(node: Node): unknown {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent?.replace(/\s+/g, ' ').trim() || null;
  if (node.nodeType !== Node.ELEMENT_NODE) return null;
  const el = node as Element;
  if (el.tagName === 'NOSCRIPT') return null;
  if (el.matches('.diagram[data-diagram]')) return ['diagram', el.getAttribute('data-diagram')];
  if (el.tagName === 'I') return ['icon', el.getAttribute('class')];
  const attrs = [...el.attributes]
    .filter(a => a.name !== 'style')
    .map(a => [a.name, a.name === 'class' ? a.value.replace(/\s*hljs\b/g, '') : a.value])
    .sort((a, b) => a[0].localeCompare(b[0]));
  const style = (el.getAttribute('style') || '')
    .split(';')
    .map(s => s.trim().replace(/\s+/g, ''))
    .filter(Boolean)
    .sort();
  return [
    el.tagName,
    attrs,
    style,
    el.matches('pre code') ? [el.textContent] : [...el.childNodes].map(canonical).filter(v => v !== null),
  ];
}

let evaluated: ReturnType<typeof evaluate> | undefined;
export function evaluatedPage() {
  evaluated ??= evaluate(
    readFileSync(new URL('./page.mdx', import.meta.url), 'utf8').replace(/^import ['"](?:\.\/secdev-guide\.css)['"];?\s*$/gm, ''),
    {
      ...runtime,
      development: false,
      baseUrl: new URL('./page.mdx', import.meta.url),
      remarkPlugins: [remarkFrontmatter, remarkMdxFrontmatter, remarkGfm],
    },
  );
  return evaluated;
}

let rendered: Promise<Document> | undefined;
export function renderedPage() {
  rendered ??= renderDocument();
  return rendered;
}

async function renderDocument() {
  const { default: Page } = await evaluatedPage();
  return new DOMParser().parseFromString(renderToStaticMarkup(runtime.jsx(Page, {})), 'text/html');
}

export function declarations(css: postcss.Root, selector: string) {
  const values: string[] = [];
  css.walkRules(selector, rule => {
    rule.walkDecls(d => {
      values.push(`${d.prop}:${d.value}`);
    });
  });
  return values;
}

export function assertFigureDefinitions(section: Element, defs: Map<string, string>) {
  for (const figure of section.querySelectorAll('.diagram[data-diagram]')) {
    const id = figure.getAttribute('data-diagram')!;
    expect(figure.getAttribute('data-definition')).toBe(defs.get(id) ?? null);
  }
}

export function chapterContracts(ids: string[]) {
  for (const id of ids) {
    sourceTest(`${id}: all text, table cells, list hierarchy, code, callouts, diagrams, links and emphasis survive`, async () => {
      const original = sourceDocument.getElementById(id)!;
      const migrated = (await renderedPage()).getElementById(id);
      expect(original).not.toBeNull();
      expect(migrated).not.toBeNull();
      expect(canonical(migrated!)).toEqual(canonical(original));
      for (const selector of ['p', 'li', 'th', 'td', 'h1', 'h2', 'h3', '.callout-title', '.callout-body', '.ck-text', 'a[href]']) {
        const content = (el: Element) =>
          [...el.querySelectorAll(selector)]
            .filter(child => !child.closest('.diagram[data-diagram]'))
            .map(child => child.textContent?.replace(/\s+/g, ' ').trim());
        expect(content(migrated!), selector).toEqual(content(original));
      }
      expect([...migrated!.querySelectorAll('pre code')].map(el => el.textContent)).toEqual(
        [...original.querySelectorAll('pre code')].map(el => el.textContent),
      );
      assertFigureDefinitions(migrated!, definitions);
    });
  }
}

export { inventory };
export const structure = (node: Node) => createHash('sha256').update(JSON.stringify(canonical(node))).digest('hex');
