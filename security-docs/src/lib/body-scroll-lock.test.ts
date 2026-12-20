import { afterEach, describe, expect, test } from 'bun:test';
import { lockBodyScroll } from './body-scroll-lock';

describe('lockBodyScroll', () => {
  const initialOverflow = document.body.style.overflow;

  afterEach(() => {
    document.body.style.overflow = initialOverflow;
  });

  test('keeps body locked until the last overlapping holder releases and restores the original overflow', () => {
    document.body.style.overflow = 'auto';

    const releaseFirst = lockBodyScroll();
    expect(document.body.style.overflow).toBe('hidden');

    const releaseSecond = lockBodyScroll();
    expect(document.body.style.overflow).toBe('hidden');

    // Releasing the first lock (even multiple times) must not drop the second lock.
    releaseFirst();
    releaseFirst();
    expect(document.body.style.overflow).toBe('hidden');

    // Releasing the final active lock restores the original value captured by the first lock.
    releaseSecond();
    expect(document.body.style.overflow).toBe('auto');
  });
});
