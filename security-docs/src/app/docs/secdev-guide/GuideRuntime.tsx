'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { lockBodyScroll } from '@/lib/body-scroll-lock';

const PROGRAMMATIC_SCROLL_IDLE_MS = 150;
const PROGRAMMATIC_SCROLL_MAX_MS = 1000;

/** Enhance server-rendered guide content; all handlers are scoped and disposed on navigation. */
export function GuideRuntime({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const guide = ref.current;
    if (!guide) return;
    const sidebar = guide.querySelector<HTMLElement>('#sidebar')!;
    const toggle = guide.querySelector<HTMLButtonElement>('#menuBtn')!;
    const backdrop = guide.querySelector<HTMLElement>('#backdrop')!;
    const content = guide.querySelector<HTMLElement>('.guide-content')!;
    const links = [...guide.querySelectorAll<HTMLAnchorElement>('#nav a[href^="#"]')];
    let open = false;
    let releaseScrollLock: (() => void) | null = null;
    let pinned = false;
    let programmaticScroll = false;
    let programmaticScrollTimer: ReturnType<typeof setTimeout> | undefined;
    let programmaticScrollMaxTimer: ReturnType<typeof setTimeout> | undefined;
    const icon = toggle.querySelector('i')!;
    // React owns the icon subtree already; switch its visible SVG through DOM cloning instead of another root.
    const originalIcon = icon.innerHTML;

    function drawer(value: boolean, restore = true) {
      if (value === open) return;
      open = value;
      sidebar.classList.toggle('open', open);
      backdrop.classList.toggle('show', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? '目次を閉じる' : '目次を開く');
      icon.className = open ? 'ti ti-x' : 'ti ti-menu-2';
      if (open) {
        releaseScrollLock ??= lockBodyScroll();
        content.inert = true;
        links[0]?.focus();
        icon.innerHTML =
          '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
      } else {
        releaseScrollLock?.();
        releaseScrollLock = null;
        content.inert = false;
        icon.innerHTML = originalIcon;
        if (restore) toggle.focus();
      }
    }

    const decode = (s: string) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    };

    function select(id: string) {
      const selected = links.find(a => decode(a.hash.slice(1)) === id);
      if (!selected) return;
      for (const a of links) {
        a.classList.toggle('active', a === selected);
        a.removeAttribute('aria-current');
      }
      selected.setAttribute('aria-current', 'location');
      const rect = selected.getBoundingClientRect();
      const bounds = sidebar.getBoundingClientRect();
      if (rect.top < bounds.top + 70 || rect.bottom > bounds.bottom - 20) {
        sidebar.scrollTop += rect.top - bounds.top - sidebar.clientHeight / 3;
      }
    }

    const intersecting = new Set<Element>();

    function syncActive() {
      if (pinned) return;
      let activeSection: Element | null = null;
      let activeTop = Infinity;
      for (const section of intersecting) {
        const top = section.getBoundingClientRect().top;
        if (top < activeTop) {
          activeSection = section;
          activeTop = top;
        }
      }
      if (activeSection) select(activeSection.id);
    }

    function clearProgrammaticScrollTimers() {
      if (programmaticScrollTimer !== undefined) {
        clearTimeout(programmaticScrollTimer);
        programmaticScrollTimer = undefined;
      }
      if (programmaticScrollMaxTimer !== undefined) {
        clearTimeout(programmaticScrollMaxTimer);
        programmaticScrollMaxTimer = undefined;
      }
    }

    function endProgrammaticScroll() {
      programmaticScroll = false;
      clearProgrammaticScrollTimers();
    }

    function pinForFragmentScroll() {
      pinned = true;
      programmaticScroll = true;
      clearProgrammaticScrollTimers();
      programmaticScrollTimer = setTimeout(endProgrammaticScroll, PROGRAMMATIC_SCROLL_IDLE_MS);
      programmaticScrollMaxTimer = setTimeout(endProgrammaticScroll, PROGRAMMATIC_SCROLL_MAX_MS);
    }

    function unpin(sync = false) {
      endProgrammaticScroll();
      if (!pinned) return;
      pinned = false;
      if (sync) syncActive();
    }

    const hash = () => {
      const id = decode(location.hash.slice(1));
      if (id) {
        pinForFragmentScroll();
        select(id);
      } else {
        unpin();
      }
    };
    hash();

    const click = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      if (target.closest('#menuBtn')) {
        drawer(!open);
        return;
      }
      if (target.closest('#backdrop')) {
        drawer(false);
        return;
      }
      const link = target.closest<HTMLAnchorElement>('#nav a[href^="#"]');
      if (link && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        const id = decode(link.hash.slice(1));
        pinForFragmentScroll();
        select(id);
        if (open) {
          drawer(false, false);
          const destination = guide.querySelector<HTMLElement>('#' + CSS.escape(id));
          destination?.setAttribute('tabindex', '-1');
          destination?.focus({ preventScroll: true });
        }
      }
    };

    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        e.preventDefault();
        drawer(false);
        return;
      }
      if (open && e.key === 'Tab') {
        const controls = [...links, toggle];
        const first = controls[0];
        const last = controls.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) {
        unpin();
      }
    };

    const release = (event: Event) => {
      if (event.target instanceof Node && sidebar.contains(event.target)) return;
      unpin();
    };

    const onScroll = (event: Event) => {
      if (event.target instanceof Node && sidebar.contains(event.target)) return;
      if (!pinned) return;
      if (programmaticScroll) {
        if (programmaticScrollTimer !== undefined) clearTimeout(programmaticScrollTimer);
        programmaticScrollTimer = setTimeout(endProgrammaticScroll, PROGRAMMATIC_SCROLL_IDLE_MS);
        return;
      }
      unpin(true);
    };

    const onScrollEnd = () => {
      if (programmaticScroll) endProgrammaticScroll();
    };

    const sections = [...guide.querySelectorAll('section[id]')];
    let observer: IntersectionObserver | undefined;
    function setupObserver() {
      if (typeof IntersectionObserver === 'undefined') return;
      observer?.disconnect();
      intersecting.clear();
      observer = new IntersectionObserver(
        entries => {
          for (const en of entries) {
            if (en.isIntersecting) intersecting.add(en.target);
            else intersecting.delete(en.target);
          }
          syncActive();
        },
        { rootMargin: `-${Math.round(window.innerHeight * 0.2)}px 0px -${Math.round(window.innerHeight * 0.7)}px 0px` },
      );
      sections.forEach(s => observer!.observe(s));
    }
    setupObserver();

    const resize = () => {
      if (window.innerWidth > 1024 && open) drawer(false);
      setupObserver();
    };

    guide.addEventListener('click', click);
    document.addEventListener('keydown', key);
    window.addEventListener('hashchange', hash);
    window.addEventListener('wheel', release, { passive: true });
    window.addEventListener('touchstart', release, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('scrollend', onScrollEnd, { passive: true });
    window.addEventListener('resize', resize);

    return () => {
      clearProgrammaticScrollTimers();
      releaseScrollLock?.();
      releaseScrollLock = null;
      if (open) {
        content.inert = false;
      }
      guide.removeEventListener('click', click);
      document.removeEventListener('keydown', key);
      window.removeEventListener('hashchange', hash);
      window.removeEventListener('wheel', release);
      window.removeEventListener('touchstart', release);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('scrollend', onScrollEnd);
      window.removeEventListener('resize', resize);
      observer?.disconnect();
    };
  }, []);

  return (
    <div className="secdev-guide" ref={ref}>
      {children}
    </div>
  );
}
