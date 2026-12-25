import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { MermaidFigure, createEngineLoader, renderDiagram, sizeSvg, type DiagramRenderer } from './MermaidFigure';
import { GuideCode } from './GuideCode';
import { diagramConfig } from './diagrams';
import { evaluatedPage, sourceTest, sourceHtml } from './fidelity-helpers';

const savedObserver = globalThis.IntersectionObserver;

beforeEach(() => {
  globalThis.IntersectionObserver = class {
    constructor(private callback: IntersectionObserverCallback) {}
    observe(target: Element) {
      this.callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
    }
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
});

afterEach(() => {
  cleanup();
  globalThis.IntersectionObserver = savedObserver;
});

const svg = '<svg viewBox="0 0 2400 120" width="2400" height="120"><text>図</text></svg>';

test('diagram rendering retains natural SVG width, readable height and overflow', () => {
  const holder = document.createElement('div');
  holder.innerHTML = sizeSvg(svg);
  const s = holder.querySelector('svg')!;
  expect(s.getAttribute('viewBox')).toBe('0 0 2400 135');
  expect(s.hasAttribute('width')).toBe(false);
  expect(s.hasAttribute('height')).toBe(false);
  expect(s.style.width).toBe('2400px');
  expect(s.style.maxWidth).toBe('none');
  expect(s.style.height).toBe('auto');
});

test('diagram failure shows byte-exact source outside role=img and allows a successful retry', async () => {
  let calls = 0;
  const source = 'flowchart TD\n A --> B';
  const renderer = async () => {
    if (++calls === 1) throw new Error('first failure');
    return { svg };
  };
  const { container, getByRole } = render(createElement(MermaidFigure, { id: 'test', label: '図テスト', source, renderer }));
  await waitFor(() => expect(getByRole('alert')).toBeDefined());
  expect(container.querySelector('pre')?.textContent).toBe(source);
  expect(getByRole('alert').closest('[role="img"]') === null).toBe(true);
  expect(container.querySelector('pre')?.closest('[role="img"]') === null).toBe(true);
  expect(getByRole('button', { name: '図の描画を再試行' }).closest('[role="img"]') === null).toBe(true);
  fireEvent.click(getByRole('button', { name: '図の描画を再試行' }));
  await waitFor(() => expect(container.querySelector('svg')).not.toBeNull());
  expect(calls).toBe(2);
  expect(getByRole('img', { name: '図テスト' }).querySelector('svg')).not.toBeNull();
});

test('malformed renderer output follows the same visible failure path', async () => {
  const { getByRole } = render(
    createElement(MermaidFigure, { id: 'invalid', label: '図テスト', source: 'flowchart TD\nA-->B', renderer: async () => ({ svg: 'invalid' }) }),
  );
  await waitFor(() => expect(getByRole('alert')).toBeDefined());
});

test('a stale asynchronous diagram result cannot overwrite a changed source', async () => {
  let finish!: (value: { svg: string }) => void;
  const renderer = () =>
    new Promise<{ svg: string }>(resolve => {
      finish = resolve;
    });
  const view = render(createElement(MermaidFigure, { id: 'stale', label: '図テスト', source: 'old', renderer }));
  await waitFor(() => expect(finish).toBeDefined());
  const first = finish;
  view.rerender(createElement(MermaidFigure, { id: 'stale', label: '図テスト', source: 'new', renderer }));
  await act(async () => {
    first({ svg });
  });
  expect(view.container.querySelector('svg')).toBeNull();
  view.unmount();
  await act(async () => {
    finish({ svg });
  });
});

test('an older render that finishes last cannot replace the newer diagram', async () => {
  const finish = new Map<string, (value: { svg: string }) => void>();
  const renderer = (_id: string, source: string) =>
    new Promise<{ svg: string }>(resolve => {
      finish.set(source, resolve);
    });
  const labelled = (text: string) => ({ svg: `<svg viewBox="0 0 100 50"><text>${text}</text></svg>` });
  const view = render(createElement(MermaidFigure, { id: 'reverse', label: '図テスト', source: 'old', renderer }));
  await waitFor(() => expect(finish.has('old')).toBe(true));
  view.rerender(createElement(MermaidFigure, { id: 'reverse', label: '図テスト', source: 'new', renderer }));
  await waitFor(() => expect(finish.has('new')).toBe(true));

  await act(async () => {
    finish.get('new')?.(labelled('新しい図'));
  });
  expect(view.container.querySelector('svg')?.textContent).toBe('新しい図');

  await act(async () => {
    finish.get('old')?.(labelled('古い図'));
  });
  expect(view.container.querySelector('svg')?.textContent).toBe('新しい図');
});

test('a pending render leaves no temporary container behind after a source change or unmount', async () => {
  const pending = new Map<string, { container: HTMLDivElement; reject: (error: Error) => void }>();
  const renderer: DiagramRenderer = (_id, source, container) =>
    new Promise((_resolve, reject) => {
      if (container) pending.set(source, { container, reject });
    });
  const figure = (source: string) => createElement(MermaidFigure, { id: 'pending', label: '図テスト', source, renderer });
  const view = render(figure('old'));
  await waitFor(() => expect(pending.has('old')).toBe(true));
  expect(pending.get('old')?.container.isConnected).toBe(true);

  // 描画の Promise は未解決のまま確認する（解決後は finally が削除するため、後始末の漏れを検出できない）
  view.rerender(figure('new'));
  await waitFor(() => expect(pending.has('new')).toBe(true));
  expect(pending.get('old')?.container.isConnected).toBe(false);
  expect(pending.get('new')?.container.isConnected).toBe(true);

  view.unmount();
  expect(pending.get('new')?.container.isConnected).toBe(false);

  await act(async () => {
    for (const { reject } of pending.values()) reject(new Error('detached container'));
  });
});

test('an older render that fails after the newer diagram is shown cannot replace it with an error', async () => {
  let failOld: ((error: Error) => void) | undefined;
  const renderer: DiagramRenderer = (_id, source) =>
    source === 'old'
      ? new Promise((_resolve, reject) => {
          failOld = reject;
        })
      : Promise.resolve({ svg });
  const figure = (source: string) => createElement(MermaidFigure, { id: 'late-failure', label: '図テスト', source, renderer });
  const view = render(figure('old'));
  await waitFor(() => expect(failOld).toBeDefined());
  view.rerender(figure('new'));
  await waitFor(() => expect(view.container.querySelector('svg')).not.toBeNull());

  await act(async () => {
    failOld?.(new Error('detached container'));
  });
  expect(view.queryByRole('alert')).toBeNull();
  expect(view.container.querySelector('svg')).not.toBeNull();
});

test('a failed engine load is reported, discarded and retried, then the loaded engine is shared', async () => {
  let loads = 0;
  const load = createEngineLoader(async () => {
    if (++loads === 1) throw new Error('chunk load failed');
    return 'engine';
  });
  await expect(load()).rejects.toThrow('chunk load failed');
  expect(await load()).toBe('engine');
  expect(await load()).toBe('engine');
  expect(loads).toBe(2);
});

test('diagrams render without IntersectionObserver support and an immediate unmount cancels the pending render', async () => {
  globalThis.IntersectionObserver = undefined as unknown as typeof IntersectionObserver;
  let calls = 0;
  const renderer = async () => {
    calls++;
    return { svg };
  };
  const figure = () => createElement(MermaidFigure, { id: 'fallback', label: '図テスト', source: 'flowchart TD\nA-->B', renderer });

  const { container } = render(figure());
  await waitFor(() => expect(container.querySelector('svg')).not.toBeNull());
  expect(calls).toBe(1);

  render(figure()).unmount();
  await act(async () => {});
  expect(calls).toBe(1);
});

test('unsupported code languages retain literal text without unsafe markup', () => {
  const source = '<script>alert("x")</script>\n  & unchanged';
  const { container } = render(createElement(GuideCode, { source, className: 'language-unsupported' }));
  expect(container.querySelector('code')?.textContent).toBe(source);
  expect(container.querySelector('script')).toBeNull();
});

test('closing or unmounting an open drawer restores scrolling and background access', async () => {
  const saved = document.body.style.overflow;
  document.body.style.overflow = 'auto';
  const { default: Page } = await evaluatedPage();
  const view = render(createElement(Page, {}));
  fireEvent.click(view.container.querySelector('#menuBtn')!);
  expect(document.body.style.overflow).toBe('hidden');
  expect(view.container.querySelector<HTMLElement>('.guide-content')?.inert).toBe(true);
  view.unmount();
  expect(document.body.style.overflow).toBe('auto');
  document.body.style.overflow = saved;
});

sourceTest('diagram configuration retains source theme, spacing and Gantt options per render', () => {
  const original = Function('return ' + sourceHtml.match(/mermaid\.initialize\((\{[\s\S]*?\n\s*\})\);/)![1])();
  delete original.startOnLoad;
  original.securityLevel = 'strict';
  expect(diagramConfig).toEqual(original);
});

test('sequence diagrams retain original 110px padding even if SVG aria role uses the shorter sequence label', () => {
  const holder = document.createElement('div');
  holder.innerHTML = sizeSvg('<svg viewBox="0 0 2400 120" aria-roledescription="sequence"></svg>', 'sequenceDiagram');
  expect(holder.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 2400 230');
});

test('MermaidFigure renders into an owned temporary container and removes it even after an error SVG is appended before rejection', async () => {
  const { default: mermaid } = await import('mermaid');
  const seenContainers: Element[] = [];
  const source = 'flowchart TD\n A --> ???';
  let attempt = 0;
  const renderSpy = spyOn(mermaid, 'render').mockImplementation(async (renderId, _text, container) => {
    expect(container).toBeInstanceOf(HTMLDivElement);
    expect(container!.isConnected).toBe(true);
    expect(document.body.contains(container!)).toBe(true);
    seenContainers.push(container!);
    if (++attempt === 1) {
      const errorWrapper = document.createElement('div');
      errorWrapper.id = `d${renderId}`;
      errorWrapper.innerHTML = `<svg id="${renderId}" class="mermaid-error-svg"><text>Syntax error in text</text></svg>`;
      container!.appendChild(errorWrapper);
      throw new Error('Syntax error in text');
    }
    return { svg, diagramType: 'flowchart-v2' };
  });

  try {
    const { container, getByRole } = render(createElement(MermaidFigure, { id: 'cleanup', label: '図テスト', source }));
    await waitFor(() => expect(getByRole('alert')).toBeDefined());
    expect(container.querySelector('pre')?.textContent).toBe(source);
    expect(seenContainers).toHaveLength(1);
    expect(seenContainers[0].isConnected).toBe(false);
    expect(document.body.querySelector('.mermaid-error-svg')).toBeNull();

    fireEvent.click(getByRole('button', { name: '図の描画を再試行' }));
    await waitFor(() => expect(container.querySelector('svg')).not.toBeNull());
    expect(seenContainers).toHaveLength(2);
    expect(seenContainers[1].isConnected).toBe(false);
    expect(getByRole('img', { name: '図テスト' }).querySelector('svg')).not.toBeNull();
  } finally {
    renderSpy.mockRestore();
  }
});

test('renderDiagram removes its temporary container in finally on both success and error-SVG rejection', async () => {
  const { default: mermaid } = await import('mermaid');
  const seenContainers: Element[] = [];
  let fail = true;
  const renderSpy = spyOn(mermaid, 'render').mockImplementation(async (renderId, _text, container) => {
    expect(container).toBeInstanceOf(HTMLDivElement);
    expect(container!.isConnected).toBe(true);
    seenContainers.push(container!);
    if (fail) {
      container!.innerHTML = `<div id="d${renderId}"><svg class="direct-error-svg"></svg></div>`;
      throw new Error('parse failed');
    }
    return { svg, diagramType: 'flowchart-v2' };
  });

  try {
    await expect(renderDiagram('secdev-direct-fail', 'invalid')).rejects.toThrow('parse failed');
    expect(seenContainers).toHaveLength(1);
    expect(seenContainers[0].isConnected).toBe(false);
    expect(document.body.querySelector('.direct-error-svg')).toBeNull();

    fail = false;
    await expect(renderDiagram('secdev-direct-ok', 'flowchart TD\nA-->B')).resolves.toMatchObject({ svg });
    expect(seenContainers).toHaveLength(2);
    expect(seenContainers[1].isConnected).toBe(false);
  } finally {
    renderSpy.mockRestore();
  }
});
