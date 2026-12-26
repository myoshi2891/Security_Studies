'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { diagramConfig } from './diagrams';

export type DiagramRenderer = (
  id: string,
  source: string,
  container?: HTMLDivElement,
  signal?: AbortSignal,
) => Promise<{ svg: string }>;

/** 読み込みを1回に共有しつつ、失敗時はキャッシュを破棄して呼び出し元へ伝播し、次回の描画で再試行させる */
export function createEngineLoader<T>(load: () => Promise<T>): () => Promise<T> {
  let cached: Promise<T> | undefined;
  return () => {
    cached ??= load().catch((error: unknown) => {
      cached = undefined;
      throw error;
    });
    return cached;
  };
}

const getEngine = createEngineLoader(() =>
  import('mermaid').then(({ default: mermaid }) => {
    mermaid.startOnLoad = false;
    return mermaid;
  }),
);

function createRenderContainer(): HTMLDivElement {
  const container = document.createElement('div');
  container.setAttribute('aria-hidden', 'true');
  container.style.position = 'fixed';
  container.style.top = '0';
  container.style.left = '0';
  container.style.width = '100%';
  container.style.height = '0';
  container.style.overflow = 'hidden';
  container.style.visibility = 'hidden';
  container.style.pointerEvents = 'none';
  document.body.appendChild(container);
  return container;
}

export const renderDiagram: DiagramRenderer = async (id, source, container, signal) => {
  await document.fonts?.ready;
  if (signal?.aborted) return { svg: '' };
  const mermaid = await getEngine();
  if (signal?.aborted) return { svg: '' };
  const target = container ?? createRenderContainer();
  try {
    return await mermaid.render(
      id,
      `---\nconfig: ${JSON.stringify(diagramConfig)}\n---\n${source}`,
      target,
    );
  } finally {
    if (!container) target.remove();
  }
};

/** Keep natural diagram width so oversized drawings remain reachable from their left edge. */
export function sizeSvg(markup: string, source = '') {
  const holder = document.createElement('div');
  holder.innerHTML = markup;
  const svg = holder.querySelector('svg');
  if (!svg) throw new Error('Mermaid returned no SVG');
  const box = (svg.getAttribute('viewBox') ?? '')
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (box.length === 4 && box.every(Number.isFinite)) {
    box[3] +=
      /^(sequenceDiagram|stateDiagram)/.test(source) ||
      /sequence|stateDiagram/.test(svg.getAttribute('aria-roledescription') ?? '')
        ? 110
        : 15;
    svg.setAttribute('viewBox', box.join(' '));
    svg.style.width = `${box[2]}px`;
  }
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.style.maxWidth = 'none';
  svg.style.height = 'auto';
  svg.style.overflow = 'visible';
  return holder.innerHTML;
}

export function MermaidFigure({
  id,
  source,
  label,
  renderer = renderDiagram,
}: {
  id: string;
  source: string;
  label: string;
  renderer?: DiagramRenderer;
}) {
  const unique = useId().replace(/[^a-z0-9_-]/gi, '');
  const ref = useRef<HTMLDivElement>(null);
  const renderSeq = useRef(0);
  const [near, setNear] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ source: string; svg?: string; failed?: boolean }>();

  useEffect(() => {
    if (near) return;
    if (typeof IntersectionObserver === 'undefined') {
      let active = true;
      queueMicrotask(() => {
        if (active) setNear(true);
      });
      return () => {
        active = false;
      };
    }
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: '600px 0px' },
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near) return;
    const controller = new AbortController();
    const container = createRenderContainer();
    const renderId = `secdev-${id}-${unique}-${++renderSeq.current}`;
    (async () => {
      try {
        const { svg } = await renderer(renderId, source, container, controller.signal);
        if (controller.signal.aborted) return;
        const sized = sizeSvg(svg, source);
        if (!controller.signal.aborted) setResult({ source, svg: sized });
      } catch {
        if (!controller.signal.aborted) setResult({ source, failed: true });
      } finally {
        container.remove();
      }
    })();
    return () => {
      controller.abort();
      // 描画が未完了でも一時コンテナを残さない（完了時の finally と重複しても無害）
      container.remove();
    };
  }, [near, id, source, renderer, unique, attempt]);

  const current = result?.source === source ? result : undefined;
  return (
    <div
      ref={ref}
      className="diagram"
      data-diagram={id}
      data-definition={source}
      tabIndex={0}
      role="region"
      aria-label={label}
    >
      {current?.svg ? (
        <div role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: current.svg }} />
      ) : current?.failed ? (
        <div>
          <p className="diagram-error" role="alert">
            この図を描画できませんでした。ソースを表示します。
          </p>
          <pre>{source}</pre>
          <button
            type="button"
            onClick={() => {
              setResult(undefined);
              setAttempt(n => n + 1);
            }}
          >
            図の描画を再試行
          </button>
        </div>
      ) : (
        <span role="status">{label} を描画中…</span>
      )}
    </div>
  );
}
