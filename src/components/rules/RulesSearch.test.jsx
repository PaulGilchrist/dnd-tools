import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import RulesSearch from './RulesSearch';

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

        it('does not scroll on load when there is no index param', () => {
            renderRulesSearch();

            act(() => {});

            expect(window.scrollTo).not.toHaveBeenCalled();
        });

        it('does not scroll for an index that matches no rule', () => {
            renderRulesSearch(['/rules/general?index=not-a-real-rule']);

            act(() => {
                if (rafCallback) rafCallback(0);
            });

            expect(window.scrollTo).not.toHaveBeenCalled();
        });
    });

    describe('click-to-anchor', () => {
        it('scrolls to a rule when its item is clicked', () => {
            renderRulesSearch();
            stubGeometry('special-types-of-movement');

            // Clicking the item navigates to /rules/general?index=<rule>,
            // which must then scroll the item into view
            fireEvent.click(document.getElementById('special-types-of-movement'));

            expect(rafCallback).toBeDefined();
            act(() => {
                rafCallback(0);
            });

            expect(window.scrollTo).toHaveBeenCalledWith({ top: 311, behavior: 'smooth' });
        });
    });

    describe('match navigation regression', () => {
        it('still scrolls to the current match via the ▼ button', () => {
            renderRulesSearch();

            fireEvent.change(screen.getByPlaceholderText('Search all rules...'), {
                target: { value: 'burrowing' }
            });

            stubGeometry('special-types-of-movement');

            // ▼ (next match): single match wraps to itself and scrolls to it
            const buttons = document.querySelectorAll('.rules-navigation button');
            fireEvent.click(buttons[1]);

            expect(window.scrollTo).toHaveBeenCalledWith({ top: 311, behavior: 'smooth' });
        });
    });

    // Regression (bug-rules-general-match-nav-mark-below-fold): match nav used
    // to scroll to the SECTION's top, so a match deep inside a tall section
    // left its <mark> below the fold with no visible cue. Nav must target the
    // highlighted mark itself (browser find-in-page behavior).
    describe('match navigation scroll target (mark vs section top)', () => {
        it('scrolls to the highlighted mark deep inside a tall section', () => {
            renderRulesSearch();

            fireEvent.change(screen.getByPlaceholderText('Search all rules...'), {
                target: { value: 'burrowing' }
            });

            // Tall section: element top at docY 500, its mark 763px lower
            // (the real #vision-and-light layout from the bug report)
            stubGeometry('special-types-of-movement', { elementTop: 500, markTop: 1263 });

            const buttons = document.querySelectorAll('.rules-navigation button');
            fireEvent.click(buttons[1]);

            // 1263 (mark doc top) - 61 (navbar) - 128 (sticky header)
            expect(window.scrollTo).toHaveBeenCalledWith({ top: 1074, behavior: 'smooth' });
            // NOT the section top (500 - 61 - 128 = 311)
            expect(window.scrollTo).not.toHaveBeenCalledWith({ top: 311, behavior: 'smooth' });
        });

        it('falls back to the element top when the match has no rendered mark', () => {
            renderRulesSearch();

            // "saving throw" matches rolling-for-half-damage through its
            // TAG-STRIPPED description, but the raw HTML never contains the
            // phrase, so no <mark> renders for it
            fireEvent.change(screen.getByPlaceholderText('Search all rules...'), {
                target: { value: 'saving throw' }
            });
            expect(
                document.querySelector('#rolling-for-half-damage mark.search-highlight')
            ).toBeNull();

            stubGeometry('rolling-for-half-damage', { elementTop: 500 });

            const buttons = document.querySelectorAll('.rules-navigation button');
            fireEvent.click(buttons[1]);

            // 500 (element doc top) - 61 (navbar) - 128 (sticky header)
            expect(window.scrollTo).toHaveBeenCalledWith({ top: 311, behavior: 'smooth' });
        });

        it('click-to-anchor still lands on the element top even when marks render', () => {
            renderRulesSearch();

            fireEvent.change(screen.getByPlaceholderText('Search all rules...'), {
                target: { value: 'burrowing' }
            });

            stubGeometry('special-types-of-movement', { elementTop: 500, markTop: 1263 });

            // Clicking the item navigates to ?index= — the deep-link path's
            // documented contract is the section-top landing, not the mark
            fireEvent.click(document.getElementById('special-types-of-movement'));

            expect(rafCallback).toBeDefined();
            act(() => {
                rafCallback(0);
            });

            expect(window.scrollTo).toHaveBeenCalledWith({ top: 311, behavior: 'smooth' });
            expect(window.scrollTo).not.toHaveBeenCalledWith({ top: 1074, behavior: 'smooth' });
        });
    });

    describe('match dedupe regression (name+desc overlap)', () => {
        it('counts an item once when BOTH its name and description contain the query', () => {
            renderRulesSearch();

            // "fly" appears in the "Flying Movement" rule's name AND description
            fireEvent.change(screen.getByPlaceholderText('Search all rules...'), {
                target: { value: 'fly' }
            });

            // Must be "1 / 1" — the old code pushed a name match AND a desc
            // match for the same item, inflating this to "1 / 2"
            expect(document.querySelector('.match-count-display').textContent.trim()).toBe('1 / 1');
        });

        it('▼ never visits a phantom duplicate stop for the same item', () => {
            renderRulesSearch();

            fireEvent.change(screen.getByPlaceholderText('Search all rules...'), {
                target: { value: 'fly' }
            });

            const buttons = document.querySelectorAll('.rules-navigation button');
            // With a single distinct match, ▼ stays on stop 1 of 1 (wraps to itself)
            fireEvent.click(buttons[1]);
            expect(document.querySelector('.match-count-display').textContent.trim()).toBe('1 / 1');
            fireEvent.click(buttons[1]);
            expect(document.querySelector('.match-count-display').textContent.trim()).toBe('1 / 1');
        });
    });

    // Regression (duplicate match counters, 2026-12-10): the sticky bar used
    // to render TWO counters with identical info — .match-counter ("X of N",
    // inside the input wrapper) AND .match-count-display ("X / N", inside the
    // ▲▼ nav row). The nav-row one is the more discoverable; the input-wrapper
    // counter and its CSS were removed. Lock the single-counter contract.
    describe('single match counter', () => {
        it('renders exactly one counter (.match-count-display, none .match-counter) with a query active', () => {
            renderRulesSearch();

            fireEvent.change(screen.getByPlaceholderText('Search all rules...'), {
                target: { value: 'movement' }
            });

            expect(document.querySelectorAll('.match-count-display')).toHaveLength(1);
            expect(document.querySelector('.match-counter')).toBeNull();
        });

        it('the surviving counter updates live when navigating matches via the ▼ button', () => {
            renderRulesSearch();

            fireEvent.change(screen.getByPlaceholderText('Search all rules...'), {
                target: { value: 'movement' }
            });
            expect(document.querySelector('.match-count-display').textContent.trim()).toBe('1 / 3');

            stubGeometry('special-types-of-movement');
            const buttons = document.querySelectorAll('.rules-navigation button');
            fireEvent.click(buttons[1]);

            expect(document.querySelector('.match-count-display').textContent.trim()).toBe('2 / 3');
        });

        it('clearing the query via Escape removes the counter from the DOM', () => {
            renderRulesSearch();

            const input = screen.getByPlaceholderText('Search all rules...');
            fireEvent.change(input, { target: { value: 'movement' } });
            expect(document.querySelector('.match-count-display')).not.toBeNull();

            fireEvent.keyDown(input, { key: 'Escape' });

            expect(input.value).toBe('');
            expect(document.querySelector('.match-count-display')).toBeNull();
            expect(document.querySelector('.match-counter')).toBeNull();
        });
    });

    // Zero-match feedback (2026-12-10 run 9 backlog): a non-empty query that
    // matches nothing rendered no feedback in the sticky bar — the 54 sections
    // just sat unhighlighted, indistinguishable from "search not working".
    // The bar now shows "No matches" (the command palette's empty-state copy)
    // inside .rules-search-container, gated on the TRIMMED query so empty and
    // whitespace-only queries stay silent. Mutually exclusive with the
    // ▲▼ nav row (matches.length > 0), keeping one feedback element per state.
    describe('zero-match feedback ("No matches" indicator)', () => {
        const typeQuery = (value) => {
            fireEvent.change(screen.getByPlaceholderText('Search all rules...'), {
                target: { value }
            });
        };

        it('renders "No matches" inside the sticky search container for a zero-match query', () => {
            renderRulesSearch();
            typeQuery('zzqxnotarule');

            const indicator = document.querySelector('.rules-search-no-matches');
            expect(indicator).not.toBeNull();
            expect(indicator.textContent).toBe('No matches');
            // Inside the sticky bar itself — not buried below the 54-section flow
            expect(indicator.closest('.rules-search-container')).not.toBeNull();
        });

        it('zero-match state renders no counter and no highlight marks', () => {
            renderRulesSearch();
            typeQuery('zzqxnotarule');

            expect(document.querySelector('.match-count-display')).toBeNull();
            expect(document.querySelectorAll('mark.search-highlight')).toHaveLength(0);
        });

        it('is absent when the query has matches — the single counter shows instead', () => {
            renderRulesSearch();
            typeQuery('movement');

            expect(document.querySelector('.rules-search-no-matches')).toBeNull();
            expect(document.querySelectorAll('.match-count-display')).toHaveLength(1);
        });

        it('is absent for an empty query', () => {
            renderRulesSearch();

            expect(document.querySelector('.rules-search-no-matches')).toBeNull();
        });

        it('is absent for a whitespace-only query', () => {
            renderRulesSearch();
            typeQuery('   ');

            expect(document.querySelector('.rules-search-no-matches')).toBeNull();
            // Whitespace trims to no matches — but expresses no query, so the
            // bar stays silent and no counter/marks appear either
            expect(document.querySelector('.match-count-display')).toBeNull();
            expect(document.querySelectorAll('mark.search-highlight')).toHaveLength(0);
        });

        it('live transition: a matching query after a zero-match query swaps the indicator for the counter', () => {
            renderRulesSearch();
            const input = screen.getByPlaceholderText('Search all rules...');

            typeQuery('zzqxnotarule');
            expect(document.querySelector('.rules-search-no-matches')).not.toBeNull();

            fireEvent.change(input, { target: { value: 'movement' } });

            expect(document.querySelector('.rules-search-no-matches')).toBeNull();
            expect(document.querySelector('.match-count-display')).not.toBeNull();
        });

        it('clearing the query via Escape removes the indicator', () => {
            renderRulesSearch();
            const input = screen.getByPlaceholderText('Search all rules...');

            typeQuery('zzqxnotarule');
            expect(document.querySelector('.rules-search-no-matches')).not.toBeNull();

            fireEvent.keyDown(input, { key: 'Escape' });

            expect(input.value).toBe('');
            expect(document.querySelector('.rules-search-no-matches')).toBeNull();
        });
    });

    // Regression (bug-rules-general-whitespace-query-bottom-empty-state): the
    // bottom "No rules found matching …" empty state was gated on the RAW
    // query's truthiness while the sticky-bar indicator above had already been
    // gated on the TRIMMED query — a whitespace-only query rendered a false
    // blame message (`No rules found matching "   "`) while the bar stayed
    // silent. Both gates now key on one trimmed source of truth
    // (trimmedSearch), so a whitespace-only query stays silent lane-wide.
    describe('bottom empty state (.empty-search-results)', () => {
        const typeQuery = (value) => {
            fireEvent.change(screen.getByPlaceholderText('Search all rules...'), {
                target: { value }
            });
        };

        it('is absent for a whitespace-only query (spaces and tab)', () => {
            renderRulesSearch();

            typeQuery('   ');
            expect(document.querySelector('.empty-search-results')).toBeNull();
            // Lane-wide silence: the sticky-bar indicator stays absent too
            expect(document.querySelector('.rules-search-no-matches')).toBeNull();

            typeQuery('\t');
            expect(document.querySelector('.empty-search-results')).toBeNull();
            expect(document.querySelector('.rules-search-no-matches')).toBeNull();
        });

        it('is absent for an empty query', () => {
            renderRulesSearch();

            expect(document.querySelector('.empty-search-results')).toBeNull();
        });

        it('still renders for a genuine zero-match query, alongside the bar indicator', () => {
            renderRulesSearch();
            typeQuery('zzqxnotarule');

            const emptyState = document.querySelector('.empty-search-results');
            expect(emptyState).not.toBeNull();
            expect(emptyState.textContent).toBe('No rules found matching "zzqxnotarule"');
            // Both feedback surfaces agree on a real zero-match query
            expect(document.querySelector('.rules-search-no-matches')).not.toBeNull();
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
