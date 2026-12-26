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

  test('does not write back a stale hidden snapshot after a legacy overlay already restored overflow', () => {
    document.body.style.overflow = 'auto';

    // Legacy overlay locks body outside lockBodyScroll.
    const legacySaved = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Shared lock (e.g. DisclaimerModal) starts while legacy lock is active.
    const releaseShared = lockBodyScroll();
    expect(document.body.style.overflow).toBe('hidden');

    // Legacy overlay closes first (e.g. viewport resize) and restores original overflow.
    document.body.style.overflow = legacySaved;
    expect(document.body.style.overflow).toBe('auto');

    // Dismissing the shared lock must not write the stale 'hidden' snapshot back.
    releaseShared();
    expect(document.body.style.overflow).toBe('auto');
  });

  test('preserves external hidden overflow when the shared lock releases before a legacy overlay closes', () => {
    document.body.style.overflow = '';

    const legacySaved = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const releaseShared = lockBodyScroll();
    releaseShared();
    expect(document.body.style.overflow).toBe('hidden');

    document.body.style.overflow = legacySaved;
    expect(document.body.style.overflow).toBe('');
  });
});
