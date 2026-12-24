import { afterEach, expect, test } from 'bun:test';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createElement } from 'react';
import { DisclaimerModal, STORAGE_KEY } from '@/components/disclaimer-modal';
import { evaluatedPage } from './fidelity-helpers';

const savedObserver = globalThis.IntersectionObserver;

afterEach(() => {
  cleanup();
  localStorage.clear();
  globalThis.IntersectionObserver = savedObserver;
  history.replaceState(null, '', location.pathname);
});

async function mount() {
  const { default: Page } = await evaluatedPage();
  return render(createElement(Page, {}));
}

test('drawer toggle, Escape and backdrop synchronize labels and restore focus', async () => {
  const { container } = await mount();
  const toggle = container.querySelector<HTMLButtonElement>('#menuBtn')!;
  fireEvent.click(toggle);
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
  expect(toggle.getAttribute('aria-label')).toBe('目次を閉じる');
  expect(container.querySelector('#sidebar')?.classList.contains('open')).toBe(true);
  expect(container.querySelector('#backdrop')?.classList.contains('show')).toBe(true);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(toggle);
  fireEvent.click(toggle);
  fireEvent.click(container.querySelector('#backdrop')!);
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
});

test('direct fragment, hash changes and clicked subsections select the exact original TOC link', async () => {
  history.replaceState(null, '', '#s32');
  const { container } = await mount();
  const selected = () => container.querySelector('#nav a[aria-current="location"]')?.getAttribute('href');
  expect(selected()).toBe('#s32');
  history.replaceState(null, '', '#s53');
  fireEvent(window, new Event('hashchange'));
  expect(selected()).toBe('#s53');
  fireEvent.click(container.querySelector('#nav a[href="#s18"]')!);
  expect(selected()).toBe('#s18');
});

test('mobile navigation traps Tab and Shift+Tab and restores background scrolling on unmount', async () => {
  const previous = document.body.style.overflow;
  const { container, unmount } = await mount();
  const toggle = container.querySelector<HTMLButtonElement>('#menuBtn')!;
  const first = container.querySelector<HTMLAnchorElement>('#nav a')!;
  fireEvent.click(toggle);
  expect(document.body.style.overflow).toBe('hidden');
  expect(container.querySelector<HTMLElement>('.guide-content')?.inert).toBe(true);
  expect(document.activeElement).toBe(first);
  fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
  expect(document.activeElement).toBe(toggle);
  fireEvent.keyDown(document, { key: 'Tab' });
  expect(document.activeElement).toBe(first);
  unmount();
  expect(document.body.style.overflow).toBe(previous);
});

test('all thirty original checkbox labels toggle independently across both checklists and retain checklist numbering hooks', async () => {
  const { container } = await mount();
  const checklists = [...container.querySelectorAll('ul.checklist')];
  expect(checklists).toHaveLength(2);
  expect(checklists[0].querySelectorAll('li')).toHaveLength(20);
  expect(checklists[1].querySelectorAll('li')).toHaveLength(10);
  const labels = [...container.querySelectorAll('.checklist label')];
  expect(labels).toHaveLength(30);
  for (const label of labels) {
    const input = label.querySelector<HTMLInputElement>('input')!;
    expect(input.checked).toBe(false);
    fireEvent.click(label);
    expect(input.checked).toBe(true);
    expect(label.querySelector('.ck-n')).not.toBeNull();
    fireEvent.click(label);
    expect(input.checked).toBe(false);
  }
});

test('a requested link outside the visible TOC scrolls its actual sidebar container', async () => {
  const { container } = await mount();
  const link = container.querySelector<HTMLElement>('#nav a[href="#s55"]')!;
  const sidebar = container.querySelector<HTMLElement>('#sidebar')!;
  Object.defineProperty(sidebar, 'clientHeight', { value: 500, configurable: true });
  sidebar.getBoundingClientRect = () => ({ top: 64, bottom: 564, height: 500 }) as DOMRect;
  link.getBoundingClientRect = () => ({ top: 1300, bottom: 1330, height: 30 }) as DOMRect;
  fireEvent.click(link);
  expect(sidebar.scrollTop).toBeGreaterThan(0);
});

test('scrollbar-driven scrolling clears TOC pin after initial fragment scroll settles while preserving pin during it', async () => {
  let notify!: (entries: IntersectionObserverEntry[]) => void;
  globalThis.IntersectionObserver = class {
    constructor(callback: IntersectionObserverCallback) {
      notify = entries => callback(entries, this as unknown as IntersectionObserver);
    }
    observe() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;

  const { container } = await mount();
  const selected = () => container.querySelector('#nav a[aria-current="location"]')?.getAttribute('href');
  const s10 = container.querySelector<HTMLElement>('section#s10')!;
  const s18 = container.querySelector<HTMLElement>('section#s18')!;
  s10.getBoundingClientRect = () => ({ top: 120 }) as DOMRect;
  s18.getBoundingClientRect = () => ({ top: 400 }) as DOMRect;

  fireEvent.click(container.querySelector('#nav a[href="#s18"]')!);
  expect(selected()).toBe('#s18');

  // Initial programmatic fragment scroll keeps the clicked TOC item pinned.
  fireEvent.scroll(window);
  notify([{ target: s10, isIntersecting: true } as unknown as IntersectionObserverEntry]);
  expect(selected()).toBe('#s18');

  // Once the programmatic fragment scroll finishes, scrollbar-driven scrolling clears the pin.
  fireEvent(window, new Event('scrollend'));
  fireEvent.scroll(window);
  expect(selected()).toBe('#s10');

  // Subsequent observer updates continue tracking the visible section.
  notify([
    { target: s10, isIntersecting: false } as unknown as IntersectionObserverEntry,
    { target: s18, isIntersecting: true } as unknown as IntersectionObserverEntry,
  ]);
  expect(selected()).toBe('#s18');
});

test('a malformed percent-encoded fragment selects nothing and leaves the drawer usable', async () => {
  history.replaceState(null, '', '#%E0%A4%A');
  const { container } = await mount();
  expect(container.querySelector('#nav a[aria-current]')).toBeNull();
  const toggle = container.querySelector<HTMLButtonElement>('#menuBtn')!;
  fireEvent.click(toggle);
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
});

test('choosing a chapter in the open mobile drawer closes it and moves focus to that chapter', async () => {
  const previous = document.body.style.overflow;
  const { container } = await mount();
  const toggle = container.querySelector<HTMLButtonElement>('#menuBtn')!;
  const destination = container.querySelector<HTMLElement>('section#s18')!;
  fireEvent.click(toggle);
  fireEvent.click(container.querySelector('#nav a[href="#s18"]')!);
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(container.querySelector<HTMLElement>('.guide-content')?.inert).toBe(false);
  expect(document.body.style.overflow).toBe(previous);
  expect(destination.getAttribute('tabindex')).toBe('-1');
  expect(document.activeElement?.id).toBe('s18');
});

for (const [name, scrollManually] of [
  ['PageDown', () => fireEvent.keyDown(document, { key: 'PageDown' })],
  ['wheel', (content: HTMLElement) => fireEvent.wheel(content)],
  ['touchstart', (content: HTMLElement) => fireEvent.touchStart(content)],
] as const) {
  test(`${name} releases a TOC pin that scrolling inside the sidebar leaves in place`, async () => {
    let notify!: (entries: IntersectionObserverEntry[]) => void;
    globalThis.IntersectionObserver = class {
      constructor(callback: IntersectionObserverCallback) {
        notify = entries => callback(entries, this as unknown as IntersectionObserver);
      }
      observe() {}
      disconnect() {}
    } as unknown as typeof IntersectionObserver;

    const { container } = await mount();
    const selected = () => container.querySelector('#nav a[aria-current="location"]')?.getAttribute('href');
    const sidebar = container.querySelector<HTMLElement>('#sidebar')!;
    const visible = [
      { target: container.querySelector('section#s10')!, isIntersecting: true } as unknown as IntersectionObserverEntry,
    ];
    fireEvent.click(container.querySelector('#nav a[href="#s18"]')!);

    // Scrolling the TOC itself is not reading the article, so the clicked chapter stays selected.
    fireEvent.wheel(sidebar);
    fireEvent.touchStart(sidebar);
    notify(visible);
    expect(selected()).toBe('#s18');

    scrollManually(container.querySelector<HTMLElement>('.guide-content')!);
    notify(visible);
    expect(selected()).toBe('#s10');
  });
}

test('viewport resize recreates IntersectionObserver with updated innerHeight, clears stale intersections, and closes open drawer past breakpoint', async () => {
  const savedInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');
  const savedInnerHeight = Object.getOwnPropertyDescriptor(window, 'innerHeight');
  const created: Array<{
    rootMargin?: string;
    observed: Element[];
    disconnected: boolean;
    notify: (entries: IntersectionObserverEntry[]) => void;
  }> = [];

  globalThis.IntersectionObserver = class {
    private record: (typeof created)[number];
    constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
      this.record = {
        rootMargin: options?.rootMargin,
        observed: [],
        disconnected: false,
        notify: entries => callback(entries, this as unknown as IntersectionObserver),
      };
      created.push(this.record);
    }
    observe(target: Element) {
      this.record.observed.push(target);
    }
    disconnect() {
      this.record.disconnected = true;
    }
  } as unknown as typeof IntersectionObserver;

  try {
    Object.defineProperty(window, 'innerWidth', { value: 375, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    const { container } = await mount();
    const sectionsCount = container.querySelectorAll('section[id]').length;
    const selected = () => container.querySelector('#nav a[aria-current="location"]')?.getAttribute('href');
    const s10 = container.querySelector<HTMLElement>('section#s10')!;
    const s18 = container.querySelector<HTMLElement>('section#s18')!;
    s10.getBoundingClientRect = () => ({ top: 100 }) as DOMRect;
    s18.getBoundingClientRect = () => ({ top: 200 }) as DOMRect;

    const sectionObservers = () => created.filter(r => r.observed.some(el => el.matches('section[id]')));
    expect(sectionObservers()).toHaveLength(1);
    expect(sectionObservers()[0].rootMargin).toBe('-160px 0px -560px 0px');
    expect(sectionObservers()[0].observed).toHaveLength(sectionsCount);

    // Populate intersecting set with s10 before resize and open drawer.
    sectionObservers()[0].notify([{ target: s10, isIntersecting: true } as unknown as IntersectionObserverEntry]);
    expect(selected()).toBe('#s10');
    fireEvent.click(container.querySelector('#menuBtn')!);
    expect(container.querySelector('#menuBtn')?.getAttribute('aria-expanded')).toBe('true');

    // Resize viewport: closes drawer and recreates observer with new rootMargin.
    Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 1000, configurable: true });
    fireEvent(window, new Event('resize'));

    expect(container.querySelector('#menuBtn')?.getAttribute('aria-expanded')).toBe('false');
    expect(sectionObservers()).toHaveLength(2);
    expect(sectionObservers()[0].disconnected).toBe(true);
    expect(sectionObservers()[1].rootMargin).toBe('-200px 0px -700px 0px');
    expect(sectionObservers()[1].observed).toHaveLength(sectionsCount);

    // If stale s10 (top 100) remained in intersecting, notifying s18 (top 200) would keep #s10 active.
    sectionObservers()[1].notify([{ target: s18, isIntersecting: true } as unknown as IntersectionObserverEntry]);
    expect(selected()).toBe('#s18');
  } finally {
    if (savedInnerWidth) Object.defineProperty(window, 'innerWidth', savedInnerWidth);
    if (savedInnerHeight) Object.defineProperty(window, 'innerHeight', savedInnerHeight);
  }
});

test('resizing past the drawer breakpoint does not cancel an active DisclaimerModal scroll lock', async () => {
  const savedOverflow = document.body.style.overflow;
  const savedInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');
  document.body.style.overflow = 'auto';
  localStorage.setItem(STORAGE_KEY, '1');

  try {
    const { default: Page } = await evaluatedPage();
    const view = render(createElement('div', {}, createElement(DisclaimerModal), createElement(Page, {})));

    Object.defineProperty(window, 'innerWidth', { value: 375, configurable: true });
    fireEvent.click(view.container.querySelector('#menuBtn')!);
    expect(document.body.style.overflow).toBe('hidden');

    // Another tab clears disclaimer consent while the drawer is open.
    localStorage.removeItem(STORAGE_KEY);
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: STORAGE_KEY,
          newValue: null,
          oldValue: '1',
          storageArea: localStorage,
        }),
      );
    });
    expect(view.getByRole('dialog')).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');

    // Resizing past 1024px closes the drawer, but DisclaimerModal must keep scrolling locked.
    Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
    fireEvent(window, new Event('resize'));
    expect(view.container.querySelector('#menuBtn')?.getAttribute('aria-expanded')).toBe('false');
    expect(document.body.style.overflow).toBe('hidden');

    // Accepting the disclaimer releases the final lock and restores the pre-lock overflow.
    fireEvent.click(view.getByRole('button', { name: '同意して閲覧する' }));
    expect(view.queryByRole('dialog')).toBeNull();
    expect(document.body.style.overflow).toBe('auto');
  } finally {
    if (savedInnerWidth) Object.defineProperty(window, 'innerWidth', savedInnerWidth);
    document.body.style.overflow = savedOverflow;
  }
});
