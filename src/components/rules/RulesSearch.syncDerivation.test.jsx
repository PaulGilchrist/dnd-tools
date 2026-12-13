// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { findRuleMatches } from './ruleSearchUtils';
import RulesSearch from './RulesSearch';

// Lock for the 2026-12-13 first-keystroke transient fix: `matches` must be
// derived SYNCHRONOUSLY during render (useMemo), NOT in an effect, and the
// highlightIndex reset must ride the same render that sees the new matches
// identity (React's "adjusting state when state changes" pattern, as in
// Spells.jsx) so no committed frame shows a stale "0 / N" / "2 / 3" counter.
//
// Why a plain DOM assertion CANNOT discriminate (playbook: "Transient-render-
// flash locking needs BOTH layers"): RTL's act() flushes effect-driven
// re-renders before assertions run, so pre-fix and post-fix code both end at
// the same final DOM. The discriminating unit probe is DERIVATION TIMING: spy
// on findRuleMatches and read the committed DOM at CALL time. With effect-
// driven derivation the call lands AFTER the first commit of the new query —
// RuleSearchItem's prop-driven marks are already in the DOM while `matches`
// state is still stale (the painted transient). With render-driven derivation
// the call lands BEFORE that commit, so the DOM still reflects the PREVIOUS
// query. The live rAF paint-frame sampler remains the durable visibility lock
// (docs/test-setup-playbook.md — "paint-visibility protocol" bullet).

vi.mock('./ruleSearchUtils', async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        findRuleMatches: vi.fn(actual.findRuleMatches)
    };
});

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
        // Name AND description both contain "fly" — dedupe to ONE match
        index: 'flying-movement',
        name: 'Flying Movement',
        description: 'A flying creature flies through the air using its fly speed.'
    }
];

// The real derivation (the vi.fn's default implementation) so recording
// wrappers can delegate without changing match results
const actualFindRuleMatches = findRuleMatches.getMockImplementation();

describe('RulesSearch synchronous match derivation', () => {
    beforeEach(() => {
        // Deep-link rAF is irrelevant here; neutralize it like the sibling
        // shortcut tests (jsdom's real rAF would fire outside act())
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
        vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
        findRuleMatches.mockImplementation(actualFindRuleMatches);
        findRuleMatches.mockClear();
    });

    const renderRulesSearch = () =>
        render(
            <MemoryRouter initialEntries={['/rules/general']}>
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
        document.querySelector('.match-count-display')?.textContent.trim();

    // Snapshot the committed DOM at the moment findRuleMatches runs — the
    // derivation-timing probe (see the header comment)
    const recordDerivations = () => {
        const calls = [];
        findRuleMatches.mockImplementation((flatRules, searchText) => {
            calls.push({
                searchText,
                marksInDom: document.querySelectorAll('mark.search-highlight').length,
                indicatorInDom: Boolean(document.querySelector('.rules-search-no-matches')),
                counterInDom: Boolean(document.querySelector('.match-count-display'))
            });
            return actualFindRuleMatches(flatRules, searchText);
        });
        return calls;
    };

    // The transient direction from the backlog: zero-match → matching. The
    // pre-fix frame painted "No matches" ALONGSIDE the fresh prop-driven
    // marks (rAF sampler t=555). Render-driven derivation must run before
    // that commit exists, so the DOM at derivation time still shows the
    // previous zero-match query — zero marks.
    it('zero-match → matching: derives before the new marks commit (no coexistence frame)', () => {
        renderRulesSearch();
        searchFor('zzqxnotarule');
        expect(document.querySelector('.rules-search-no-matches')).not.toBeNull();

        const calls = recordDerivations();
        searchFor('movement');

        // Exactly ONE derivation for the new query: the render-phase reset
        // re-renders, but useMemo's cache holds — no double-derive, no loop
        const deriving = calls.filter((c) => c.searchText === 'movement');
        expect(deriving).toHaveLength(1);
        // Effect-driven derivation reads marks ALREADY committed for the new
        // query while `matches` state is stale (the transient); render-driven
        // derivation runs pre-commit, against the previous query's DOM
        expect(deriving[0].marksInDom).toBe(0);

        // The committed result agrees in one state: counter back at 1 / 3
        // (movement + Special Types of Movement + Flying Movement), indicator
        // gone, marks present
        expect(counterText()).toBe('1 / 3');
        expect(document.querySelector('.rules-search-no-matches')).toBeNull();
        expect(document.querySelectorAll('mark.search-highlight').length).toBeGreaterThan(0);
    });

    // The reverse transition: matching → zero-match. The stale-window frame
    // there is the OLD counter still committed while the new query's marks
    // are already gone. Render-driven derivation must run before that commit,
    // so the DOM at derivation time still shows the previous matching query.
    it('matching → zero-match: derives before the stale-counter frame commits', () => {
        renderRulesSearch();
        searchFor('movement');
        expect(counterText()).toBe('1 / 3');

        const calls = recordDerivations();
        searchFor('zzqxnotarule');

        const deriving = calls.filter((c) => c.searchText === 'zzqxnotarule');
        expect(deriving).toHaveLength(1);
        expect(deriving[0].marksInDom).toBeGreaterThan(0);

        // Committed result: indicator + bottom empty state, no counter, no marks
        expect(document.querySelector('.rules-search-no-matches')).not.toBeNull();
        expect(document.querySelector('.match-count-display')).toBeNull();
        expect(document.querySelectorAll('mark.search-highlight')).toHaveLength(0);
    });

    // Contract lock (passes pre-fix too — act() flushes the effect reset, so
    // this is NOT the timing discriminator; the paint-level "no stale count
    // frame" guarantee is locked by the live rAF sampler instead): a query
    // change re-seeds the counter to 1 / N even after ▲▼ moved it.
    it('a query change re-seeds the counter to 1 / N after ▲▼ moved it', () => {
        renderRulesSearch();
        searchFor('movement');

        const buttons = document.querySelectorAll('.rules-navigation button');
        fireEvent.click(buttons[1]); // ▼ → match 2 of 3
        expect(counterText()).toBe('2 / 3');

        searchFor('fly'); // name+desc overlap dedupes to one match
        // The render that computes the new matches also re-seeds
        // highlightIndex — the counter lands on 1 / 1, never "0 / 1" or a
        // stale "2 / N"
        expect(counterText()).toBe('1 / 1');
    });
});