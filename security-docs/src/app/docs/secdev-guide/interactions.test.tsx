import { afterEach, expect, test } from 'bun:test';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { createElement } from 'react';
import { evaluatedPage } from './fidelity-helpers';

afterEach(() => {
  cleanup();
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
