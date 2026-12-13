// @maintained-by-ai 2026-12-13
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { scrollBehavior } from './scrollBehavior';

// Locks the reduced-motion scroll contract: the JS smooth-scroll call sites
// (src/data/utils.js scrollIntoView, BackToTop.jsx, RulesSearch.jsx,
// PlayerClassFeatures.jsx) must jump instead of glide when the OS asks to
// suppress motion. jsdom does not implement window.matchMedia, so every
// case stubs it explicitly.
describe('scrollBehavior', () => {
    let originalMatchMedia;

    beforeEach(() => {
        originalMatchMedia = window.matchMedia;
    });

    afterEach(() => {
        window.matchMedia = originalMatchMedia;
    });

    it("returns 'auto' when prefers-reduced-motion: reduce matches", () => {
        window.matchMedia = vi.fn(() => ({ matches: true }));
        expect(scrollBehavior()).toBe('auto');
        expect(window.matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
    });

    it("returns 'smooth' when the preference does not match", () => {
        window.matchMedia = vi.fn(() => ({ matches: false }));
        expect(scrollBehavior()).toBe('smooth');
    });

    it("defaults to 'smooth' when matchMedia is unavailable (jsdom)", () => {
        delete window.matchMedia;
        expect(scrollBehavior()).toBe('smooth');
    });
});