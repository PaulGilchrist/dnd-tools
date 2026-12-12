import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { scrollIntoView } from './utils';

// jsdom's default viewport height — the in-view guard's "fully visible" band
// runs from the 61px navbar line down to this value. Set explicitly per test
// so the boundary cases read against a known viewport.
const VIEWPORT_HEIGHT = 768;

// Mock a card element whose .card-header occupies [headerTop, headerBottom]
// and whose card container top is cardTop. querySelector returns the header
// only for '.card-header' (null elsewhere — the flat-lane fallback path).
function mockCard({ cardTop, headerTop, headerBottom }) {
   const header = { getBoundingClientRect: () => ({ top: headerTop, bottom: headerBottom }) };
   return {
      getBoundingClientRect: () => ({ top: cardTop }),
      querySelector: (selector) => (selector === '.card-header' ? header : null),
   };
}

describe('scrollIntoView', () => {
   let originalScrollTo;
   let originalGetElementById;
   let originalInnerHeight;
   let originalPageYOffset;

   beforeEach(() => {
      originalScrollTo = window.scrollTo;
      originalGetElementById = document.getElementById;
      originalInnerHeight = window.innerHeight;
      originalPageYOffset = window.pageYOffset;
      window.scrollTo = vi.fn();
      document.getElementById = vi.fn();
      Object.defineProperty(window, 'innerHeight', { value: VIEWPORT_HEIGHT, writable: true, configurable: true });
      vi.useFakeTimers();
   });

   afterEach(() => {
      window.scrollTo = originalScrollTo;
      document.getElementById = originalGetElementById;
      Object.defineProperty(window, 'innerHeight', { value: originalInnerHeight, writable: true, configurable: true });
      Object.defineProperty(window, 'pageYOffset', { value: originalPageYOffset, writable: true, configurable: true });
      vi.useRealTimers();
   });

   const setPageYOffset = (value) => {
      Object.defineProperty(window, 'pageYOffset', { value, writable: true, configurable: true });
   };

   it('does nothing when element is not found', () => {
      document.getElementById.mockReturnValue(null);
      scrollIntoView('test-index');
      vi.advanceTimersByTime(300);
      expect(window.scrollTo).not.toHaveBeenCalled();
   });

   it('scrolls to element when found and the header is below the viewport bottom', () => {
      // Header top 900 — past the 768px viewport bottom: out of view, scroll required
      document.getElementById.mockReturnValue(mockCard({ cardTop: 900, headerTop: 900, headerBottom: 956 }));
      setPageYOffset(50);

      scrollIntoView('test-index');
      vi.advanceTimersByTime(300);

      expect(window.scrollTo).toHaveBeenCalledWith({
         top: 889, // 50 + 900 - 61 (navbar offset)
         behavior: 'smooth',
      });
   });

   it('scrolls when the header is clipped above the navbar line', () => {
      // Header top 40 — above the 61px navbar line: partially hidden under the
      // fixed navbar, so the landing contract must still bring it to 61
      document.getElementById.mockReturnValue(mockCard({ cardTop: 40, headerTop: 40, headerBottom: 96 }));
      setPageYOffset(500);

      scrollIntoView('test-index');
      vi.advanceTimersByTime(300);

      expect(window.scrollTo).toHaveBeenCalledWith({
         top: 479, // 500 + 40 - 61 (navbar offset)
         behavior: 'smooth',
      });
   });

   it('scrolls when the header top is visible but the header hangs past the viewport bottom', () => {
      // "Below the viewport bottom" — the top edge alone does not make the
      // header fully visible, so the out-of-view path still scrolls
      document.getElementById.mockReturnValue(mockCard({ cardTop: 700, headerTop: 700, headerBottom: 800 }));
      setPageYOffset(0);

      scrollIntoView('test-index');
      vi.advanceTimersByTime(300);

      expect(window.scrollTo).toHaveBeenCalledWith({
         top: 639, // 0 + 700 - 61 (navbar offset)
         behavior: 'smooth',
      });
   });

   it('skips the scroll when the header is already fully visible below the navbar line', () => {
      // The expansion-jump guard: a fully visible card expanding under the
      // cursor must not move the page (the card top sits mid-viewport, the
      // whole header above the bottom edge)
      document.getElementById.mockReturnValue(mockCard({ cardTop: 422, headerTop: 422, headerBottom: 478 }));
      setPageYOffset(0);

      scrollIntoView('test-index');
      vi.advanceTimersByTime(300);

      expect(window.scrollTo).not.toHaveBeenCalled();
   });

   it('skips the scroll when the header bottom sits exactly on the viewport bottom', () => {
      // Boundary: bottom === innerHeight is still fully visible
      document.getElementById.mockReturnValue(mockCard({ cardTop: 712, headerTop: 712, headerBottom: VIEWPORT_HEIGHT }));
      setPageYOffset(0);

      scrollIntoView('test-index');
      vi.advanceTimersByTime(300);

      expect(window.scrollTo).not.toHaveBeenCalled();
   });

   it('scrolls when the header top sits exactly on the navbar line minus one pixel', () => {
      // Boundary: top === 60 is clipped by the navbar — out of view
      document.getElementById.mockReturnValue(mockCard({ cardTop: 60, headerTop: 60, headerBottom: 116 }));
      setPageYOffset(0);

      scrollIntoView('test-index');
      vi.advanceTimersByTime(300);

      expect(window.scrollTo).toHaveBeenCalledWith({
         top: -1, // 0 + 60 - 61 (navbar offset)
         behavior: 'smooth',
      });
   });

   it('skips the scroll for a flat-lane element (no .card-header) already fully in view', () => {
      // Flat lanes (fighting styles / weapon masteries) key the id on a
      // non-card element — the guard checks the whole element instead
      const element = {
         getBoundingClientRect: () => ({ top: 200, bottom: 260 }),
         querySelector: () => null,
      };
      document.getElementById.mockReturnValue(element);
      setPageYOffset(0);

      scrollIntoView('test-index');
      vi.advanceTimersByTime(300);

      expect(window.scrollTo).not.toHaveBeenCalled();
   });

   it('scrolls for a flat-lane element (no .card-header) out of view', () => {
      const element = {
         getBoundingClientRect: () => ({ top: 900, bottom: 940 }),
         querySelector: () => null,
      };
      document.getElementById.mockReturnValue(element);
      setPageYOffset(0);

      scrollIntoView('test-index');
      vi.advanceTimersByTime(300);

      expect(window.scrollTo).toHaveBeenCalledWith({
         top: 839, // 0 + 900 - 61 (navbar offset)
         behavior: 'smooth',
      });
   });

   it('evaluates visibility inside the settle timeout, not at call time', () => {
      // The decision reads the DOM after the 300ms render settle — a header
      // out of view at call time but rendered into view by settle time skips
      // the scroll (an out-of-view call-time decision would have scrolled)
      let headerTop = 900; // out of view at call time
      const header = { getBoundingClientRect: () => ({ top: headerTop, bottom: headerTop + 56 }) };
      const card = {
         getBoundingClientRect: () => ({ top: headerTop }),
         querySelector: (selector) => (selector === '.card-header' ? header : null),
      };
      document.getElementById.mockReturnValue(card);
      setPageYOffset(0);

      scrollIntoView('test-index');
      headerTop = 422; // the expanded card body settles into view before the timeout fires
      vi.advanceTimersByTime(300);

      expect(window.scrollTo).not.toHaveBeenCalled();
   });
});
