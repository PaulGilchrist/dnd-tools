// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import RulesSearch from './RulesSearch';

// Component-level behavior locks for the rules search lane. Matching and
// highlighting are unit-tested in ruleSearchUtils.test.js and
// RuleSearchItem.test.jsx; keyboard shortcuts (↑↓ / Alt+J/K / Escape) are
// locked in RulesSearch.shortcuts.test.jsx. This file covers only the
// mouse/URL-driven scroll contracts, the match counter, and the zero-match
// feedback gates.

const mockRules = [
    {
        index: 'movement',
        name: 'Movement',
        description: 'Your speed determines how far you can move.',
        subsections: [
            {
                index: 'special-types-of-movement',
                name: 'Special Types of Movement',
                description: 'Burrowing, climbing, and swimming speeds.'
            },
            {
                index: 'visible-forces',
                name: 'Visible and Invisible Forces',
                description: 'You can see nothing in total darkness.'
            }
        ]
    },
    {
        // Name AND description both contain "fly" — exercises the
        // name+desc overlap that used to double-count as two matches
        index: 'flying-movement',
        name: 'Flying Movement',
        description: 'A flying creature flies through the air using its fly speed.'
    },
    {
        // "saving throw" exists only AFTER tag stripping: findRuleMatches
        // searches tag-stripped text and counts this item, but the highlighter
        // works on the raw HTML and finds no phrase — no <mark> renders
        // (the fallback-to-element-top path of match navigation)
        index: 'rolling-for-half-damage',
        name: 'Rolls',
        description: 'The target rolls a saving <b>throw</b> and takes half damage.'
    }
];

// Captured instead of run synchronously so tests can stub element geometry
// (jsdom reports zeros) before the scroll callback reads it
let rafCallback;

// Sticky-header-aware scroll math: elementTop + pageYOffset - 61 (navbar) - header.offsetHeight.
// When the element contains a rendered <mark> (an active query), match navigation
// targets the MARK — stub its geometry too (defaults to the element's top).
const stubGeometry = (elementId, { elementTop = 500, headerHeight = 128, markTop = elementTop } = {}) => {
    const element = document.getElementById(elementId);
    element.getBoundingClientRect = () => ({
        top: elementTop,
        bottom: elementTop + 100,
        left: 0,
        right: 900,
        width: 900,
        height: 100,
        x: 0,
        y: elementTop
    });
    const mark = element.querySelector('mark.search-highlight');
    if (mark) {
        mark.getBoundingClientRect = () => ({
            top: markTop,
            bottom: markTop + 16,
            left: 0,
            right: 60,
            width: 60,
            height: 16,
            x: 0,
            y: markTop
        });
    }
    const header = document.querySelector('.rules-search-container');
    Object.defineProperty(header, 'offsetHeight', { value: headerHeight, configurable: true });
};

describe('RulesSearch', () => {
    beforeEach(() => {
        rafCallback = undefined;
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
            rafCallback = cb;
            return 1;
        });
        vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    const renderRulesSearch = (initialEntries = ['/rules/general']) =>
        render(
            <MemoryRouter initialEntries={initialEntries}>
                <Routes>
                    <Route
                        path="/rules/general"
                        element={<RulesSearch rules={mockRules} ruleVersion="5e" />}
                    />
                </Routes>
            </MemoryRouter>
        );

    const searchFor = (value) =>
        fireEvent.change(screen.getByPlaceholderText('Search all rules...'), {
            target: { value }
        });

    const counterText = () =>
        document.querySelector('.match-count-display').textContent.trim();

    describe('deep-link scroll (?index=)', () => {
        it('scrolls to the linked rule on a cold-load deep link', () => {
            renderRulesSearch(['/rules/general?index=special-types-of-movement']);

            // The mount effect scheduled the scroll via requestAnimationFrame
            expect(rafCallback).toBeDefined();
            stubGeometry('special-types-of-movement');

            act(() => {
                rafCallback(0);
            });

            // 500 (element doc top) + 0 (pageYOffset) - 61 (navbar) - 128 (sticky header height)
            expect(window.scrollTo).toHaveBeenCalledWith({ top: 311, behavior: 'smooth' });
        });

        it.each([
            ['no index param', '/rules/general'],
            ['an index that matches no rule', '/rules/general?index=not-a-real-rule']
        ])('does not scroll on load (%s)', (_label, entry) => {
            renderRulesSearch([entry]);

            act(() => {
                if (rafCallback) rafCallback(0);
            });

            expect(window.scrollTo).not.toHaveBeenCalled();
        });
    });

    // Regression (bug-rules-general-match-nav-mark-below-fold): match nav used
    // to scroll to the SECTION's top, so a match deep inside a tall section
    // left its <mark> below the fold with no visible cue. Nav must target the
    // highlighted mark itself (browser find-in-page behavior) — but the
    // click-to-anchor / deep-link path keeps its section-top landing contract.
    describe('click-to-anchor', () => {
        it('lands on the element top, not the highlighted mark, even when a mark renders', () => {
            renderRulesSearch();
            searchFor('burrowing');

            // Tall section: element top at docY 500, its mark 763px lower
            stubGeometry('special-types-of-movement', { elementTop: 500, markTop: 1263 });

            // Clicking the item navigates to /rules/general?index=<rule>,
            // which must then scroll the item into view
            fireEvent.click(document.getElementById('special-types-of-movement'));

            expect(rafCallback).toBeDefined();
            act(() => {
                rafCallback(0);
            });

            // 500 (element doc top) - 61 (navbar) - 128 (sticky header)
            expect(window.scrollTo).toHaveBeenCalledWith({ top: 311, behavior: 'smooth' });
            // NOT the mark (1263 - 61 - 128 = 1074)
            expect(window.scrollTo).not.toHaveBeenCalledWith({ top: 1074, behavior: 'smooth' });
        });
    });

    describe('match navigation scroll target (mark vs section top)', () => {
        it('▼ scrolls to the highlighted mark deep inside a tall section', () => {
            renderRulesSearch();
            searchFor('burrowing');

            // Tall section: element top at docY 500, its mark 763px lower
            // (the real #vision-and-light layout from the bug report)
            stubGeometry('special-types-of-movement', { elementTop: 500, markTop: 1263 });

            // ▼ (next match): single match wraps to itself and scrolls to it
            const buttons = document.querySelectorAll('.rules-navigation button');
            fireEvent.click(buttons[1]);

            // 1263 (mark doc top) - 61 (navbar) - 128 (sticky header)
            expect(window.scrollTo).toHaveBeenCalledWith({ top: 1074, behavior: 'smooth' });
            // NOT the section top (500 - 61 - 128 = 311)
            expect(window.scrollTo).not.toHaveBeenCalledWith({ top: 311, behavior: 'smooth' });
        });

        it('▼ falls back to the element top when the match has no rendered mark', () => {
            renderRulesSearch();

            // "saving throw" matches rolling-for-half-damage through its
            // TAG-STRIPPED description, but the raw HTML never contains the
            // phrase, so no <mark> renders for it
            searchFor('saving throw');
            expect(
                document.querySelector('#rolling-for-half-damage mark.search-highlight')
            ).toBeNull();

            stubGeometry('rolling-for-half-damage', { elementTop: 500 });

            const buttons = document.querySelectorAll('.rules-navigation button');
            fireEvent.click(buttons[1]);

            // 500 (element doc top) - 61 (navbar) - 128 (sticky header)
            expect(window.scrollTo).toHaveBeenCalledWith({ top: 311, behavior: 'smooth' });
        });
    });

    // Regression (match dedupe, name+desc overlap): the old code pushed a name
    // match AND a desc match for the same item, inflating the counter to
    // "1 / 2" and giving ▼ a phantom duplicate stop. (findRuleMatches dedupe
    // itself is unit-tested in ruleSearchUtils.test.js; this locks the
    // component wiring and the no-phantom-stop navigation behavior.)
    describe('match dedupe (name+desc overlap)', () => {
        it('counts an item once and never stops twice on it', () => {
            renderRulesSearch();

            // "fly" appears in the "Flying Movement" rule's name AND description
            searchFor('fly');
            expect(counterText()).toBe('1 / 1');

            // With a single distinct match, ▼ stays on stop 1 of 1 (wraps to itself)
            const buttons = document.querySelectorAll('.rules-navigation button');
            fireEvent.click(buttons[1]);
            expect(counterText()).toBe('1 / 1');
            fireEvent.click(buttons[1]);
            expect(counterText()).toBe('1 / 1');
        });
    });

    // Regression (duplicate match counters, 2026-12-10): the sticky bar used
    // to render TWO counters with identical info — .match-counter ("X of N")
    // AND .match-count-display ("X / N"). The input-wrapper counter was
    // removed; lock the single-counter contract and its live updates.
    describe('single match counter', () => {
        it('renders exactly one counter (no legacy .match-counter) and updates live via ▼', () => {
            renderRulesSearch();
            searchFor('movement');

            expect(document.querySelectorAll('.match-count-display')).toHaveLength(1);
            expect(document.querySelector('.match-counter')).toBeNull();
            expect(counterText()).toBe('1 / 3');

            stubGeometry('special-types-of-movement');
            const buttons = document.querySelectorAll('.rules-navigation button');
            fireEvent.click(buttons[1]);

            expect(counterText()).toBe('2 / 3');
        });
    });

    // Zero-match feedback (2026-12-10): a non-empty query that matches nothing
    // rendered no feedback — the sections just sat unhighlighted,
    // indistinguishable from "search not working". The sticky bar now shows
    // "No matches" and the flow bottom a "No rules found matching …" state.
    // Both gates key on the TRIMMED query (trimmedSearch), so empty and
    // whitespace-only queries stay silent lane-wide, and the indicator is
    // mutually exclusive with the ▲▼ nav row (matches.length > 0).
    // (Escape-clearing is locked in RulesSearch.shortcuts.test.jsx; the
    // feedback removal after clearing is a consequence of the same gate.)
    describe('zero-match feedback', () => {
        it('shows the sticky-bar indicator and the bottom empty state for a genuine zero-match query — and nothing else', () => {
            renderRulesSearch();
            searchFor('zzqxnotarule');

            const indicator = document.querySelector('.rules-search-no-matches');
            expect(indicator).not.toBeNull();
            expect(indicator.textContent).toBe('No matches');
            // Inside the sticky bar itself — not buried below the flow
            expect(indicator.closest('.rules-search-container')).not.toBeNull();

            const emptyState = document.querySelector('.empty-search-results');
            expect(emptyState).not.toBeNull();
            expect(emptyState.textContent).toBe('No rules found matching "zzqxnotarule"');

            // Feedback is mutually exclusive with the match counter/nav row
            expect(document.querySelector('.match-count-display')).toBeNull();
            expect(document.querySelectorAll('mark.search-highlight')).toHaveLength(0);
        });

        it.each([
            ['empty', ''],
            ['whitespace-only', '   '],
            ['tab-only', '\t']
        ])('stays silent lane-wide for a %s query', (_label, value) => {
            renderRulesSearch();
            searchFor(value);

            expect(document.querySelector('.rules-search-no-matches')).toBeNull();
            expect(document.querySelector('.empty-search-results')).toBeNull();
            expect(document.querySelector('.match-count-display')).toBeNull();
            expect(document.querySelectorAll('mark.search-highlight')).toHaveLength(0);
        });

        it('swaps the indicator for the counter when a matching query replaces a zero-match one', () => {
            renderRulesSearch();
            searchFor('zzqxnotarule');
            expect(document.querySelector('.rules-search-no-matches')).not.toBeNull();

            searchFor('movement');

            expect(document.querySelector('.rules-search-no-matches')).toBeNull();
            expect(document.querySelector('.match-count-display')).not.toBeNull();
        });
    });

    // Regression: the sticky search bar is a bare <div> (no <form>), so
    // print.css's form-based hide list never matched it and the input +
    // match counter + ▲▼ nav leaked into print output. The no-print utility
    // class (print.css: body .no-print { display: none }) is the lock.
    describe('print chrome (no-print)', () => {
        it('marks the sticky search container no-print', () => {
            const { container } = renderRulesSearch();

            expect(container.querySelector('.rules-search-container')).toHaveClass('no-print');
        });
    });
});