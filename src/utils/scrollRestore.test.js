// @maintained-by-ai 2026-12-13
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { restoreScrollAfterSettle } from './scrollRestore';

// jsdom has no layout: scrollHeight is permanently 0 and window.scrollY a
// static 0. Stub both (defineProperty mirrors BackToTop.test.jsx's scrollY
// convention) and give the scrollTo mock the browser's clamp behavior so the
// tests observe the same landing physics the utility reasons about. The
// height stub also counts reads: the polling loop's only observable effect in
// jsdom is reading scrollHeight, so a frozen read count proves the loop
// truly stopped (a scrollTo call count cannot — `restored` gates repeats).
const TUNING = { pollMs: 100, stableReads: 3, confirmReads: 6, maxPolls: 20 };

describe('restoreScrollAfterSettle', () => {
    let originalScrollTo;
    let scrollY;
    let heightReads;

    const setDocumentHeight = (height) => {
        heightReads = 0;
        Object.defineProperty(document.documentElement, 'scrollHeight', {
            configurable: true,
            get: () => {
                heightReads += 1;
                return height;
            },
        });
    };

    beforeEach(() => {
        originalScrollTo = window.scrollTo;
        vi.useFakeTimers();
        scrollY = 0;
        Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY });
        Object.defineProperty(window, 'innerHeight', { configurable: true, value: 768 });
        // The browser clamps scrollTo to maxScrollY = scrollHeight - innerHeight;
        // the mock mirrors the object form ({ top, behavior }) the utility sends.
        window.scrollTo = vi.fn(({ top }) => {
            const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
            scrollY = Math.min(top, maxScroll);
        });
    });

    afterEach(() => {
        window.scrollTo = originalScrollTo;
        vi.useRealTimers();
    });

    it('restores the captured position once the document height settles', () => {
        setDocumentHeight(30000);

        restoreScrollAfterSettle(5000, TUNING);

        // Two equal reads are not yet stable — no restore.
        vi.advanceTimersByTime(200);
        expect(window.scrollTo).not.toHaveBeenCalled();

        // Third equal read → restore (the browser lands it unclamped here).
        vi.advanceTimersByTime(100);
        expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 5000, behavior: 'instant' });
        expect(scrollY).toBe(5000);
    });

    it('confirms the landing with a further stability window, then stops polling', () => {
        setDocumentHeight(30000);
        restoreScrollAfterSettle(5000, TUNING);

        // Restores at ~300ms, confirm window completes at ~900ms; 1500ms is
        // well past both. Sanity first: the loop must have been polling.
        vi.advanceTimersByTime(TUNING.pollMs * 15);
        const readsAfterSettle = heightReads;
        expect(readsAfterSettle).toBeGreaterThan(0);

        // The confirm window elapsed → the timer is cleared: no more height
        // reads (a loop that never finished would keep reading every pollMs).
        vi.advanceTimersByTime(TUNING.pollMs * 15);
        expect(heightReads).toBe(readsAfterSettle);
        expect(scrollY).toBe(5000);
    });

    it('re-restores when the roster mounts late (false stability during the loading phase)', () => {
        setDocumentHeight(800); // loading document — maxScrollY 32

        restoreScrollAfterSettle(5000, TUNING);
        vi.advanceTimersByTime(300); // false-stable → restore #1 clamps to 32
        expect(scrollY).toBe(32);

        setDocumentHeight(30000); // the real roster mounts — height changes
        vi.advanceTimersByTime(500); // re-settle → restore #2 lands the target
        expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 5000, behavior: 'instant' });
        expect(scrollY).toBe(5000);
    });

    it('cancel stops polling before any restore', () => {
        setDocumentHeight(30000);
        const cancel = restoreScrollAfterSettle(5000, TUNING);

        cancel();
        vi.advanceTimersByTime(TUNING.pollMs * 15);

        expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it('best-effort restores at the deadline when the height never settles', () => {
        let height = 1000;
        Object.defineProperty(document.documentElement, 'scrollHeight', {
            configurable: true,
            get: () => (height += 100), // grows on every read — never stable
        });

        restoreScrollAfterSettle(5000, TUNING);
        vi.advanceTimersByTime(TUNING.pollMs * (TUNING.maxPolls + 1));

        expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 5000, behavior: 'instant' });
    });
});