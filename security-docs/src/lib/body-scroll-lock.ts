const activeLocks = new Set<symbol>();
let savedOverflow: string | null = null;

/**
 * Acquire a shared lock on `document.body.style.overflow`.
 * Only the first active lock captures the previous overflow value, and only
 * releasing the last active lock restores it so concurrent overlays (such as
 * the root DisclaimerModal and a guide drawer) do not cancel each other's lock.
 */
export function lockBodyScroll(): () => void {
  const token = Symbol('body-scroll-lock');
  if (activeLocks.size === 0) {
    savedOverflow = document.body.style.overflow;
  }
  activeLocks.add(token);
  document.body.style.overflow = 'hidden';

  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (!activeLocks.delete(token)) return;
    if (activeLocks.size === 0) {
      // Only restore if the body is still locked; avoids writing back a stale 'hidden'
      // snapshot when an external/legacy overlay already restored the original overflow.
      if (document.body.style.overflow === 'hidden') {
        document.body.style.overflow = savedOverflow ?? '';
      }
      savedOverflow = null;
    }
  };
}
