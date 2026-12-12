// JS-driven smooth scrolling must consult the OS reduced-motion setting:
// per spec an explicit `behavior` option on window.scrollTo OVERRIDES the
// CSS `scroll-behavior` property, so the global
// `@media (prefers-reduced-motion: reduce)` block (src/index.css) cannot
// suppress a hardcoded `behavior: 'smooth'` — vestibular-motion users still
// get the animated glide. Every smooth-scroll call site (data/utils.js
// scrollIntoView, BackToTop, rules search, player-class features header)
// routes through this helper instead; the dice roller's matchMedia check
// (diceScene.js) is the in-repo precedent. scrollRestore.js keeps its
// 'instant' behavior — a restoration is not a navigation and needs no
// preference check.

/**
 * Scroll behavior for JS `window.scrollTo` calls, honoring
 * `prefers-reduced-motion: reduce`: 'auto' (instant jump) when the OS asks
 * to suppress motion, 'smooth' otherwise. Defaults to 'smooth' when
 * matchMedia is unavailable (jsdom does not implement it) — the safe default
 * that keeps existing test expectations green.
 *
 * @returns {'auto'|'smooth'} the behavior option for window.scrollTo
 */
export function scrollBehavior() {
    if (!window.matchMedia) {
        return 'smooth';
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth';
}