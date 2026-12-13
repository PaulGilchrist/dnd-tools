// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useSearchParams } from 'react-router-dom';
import PlayerClasses from './PlayerClasses';

// Regression lock for bug-classes-5e-dual-expansion-stale-state: the 5e PlayerClass
// card kept isExpanded in usePlayerClassLogic seeded ONCE from the expand prop with
// no prop-sync (SpellCard/MagicItemCard carry the sync effect), so card-to-card
// switching left the PREVIOUS card expanded — two `.card.active` bodies mounted while
// ?index= named one card, and toggling the stale card off wiped the URL while the
// current card stayed expanded (divergence in both directions). Contract locked here
// as one lifecycle per entry style (click-expanded first card vs. cold deep link):
// the lane URL is the single-expansion source of truth — at most one `.card.active`
// with a mounted body at any time, matching ?index=, through expand → switch →
// toggle-off. The cold deep-link MOUNT contract lives in PlayerClasses.deepLink.test.jsx
// and PlayerClasses.urlSync.test.jsx (not re-locked here).
// Convention: REAL child tree + mocked data/hooks/scroll (PlayerClasses.urlSync.test.jsx).

const useVersionedDataState = { data: [], loading: false };
const useRuleVersionState = { ruleVersion: '5e' };

vi.mock('../../../hooks/useVersionedData', () => ({
    useVersionedData: vi.fn(() => useVersionedDataState),
}));

vi.mock('../../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => useRuleVersionState),
}));

// Load-bearing — keep (F6 audit 2026-12-13): the rendered tree CALLS the helper on the
// tested paths — PlayerClassHeader.jsx fires scrollIntoView(playerClass.index) on each
// expansion (these tests expand/switch/collapse; the cold deep-link case mounts already
// expanded) and PlayerClasses.jsx fires scrollIntoView(shownCard) via rAF on each
// ?index= change. Unmocked, the real helper's 300ms setTimeout outlives the synchronous
// test body and reaches window.scrollTo (not implemented in jsdom) — the mock
// deterministically isolates that side effect. (The file only passes unmocked today by
// timer-luck: the deferred callback lands after RTL cleanup has torn the DOM down.)
vi.mock('../../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

vi.mock('../../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

// URL probe: the router's location is the only URL authority under MemoryRouter
// (UrlParamsProbe convention, PlayerClasses.urlSync.test.jsx).
function UrlParamsProbe() {
    const [searchParams] = useSearchParams();
    return <span data-testid="url-search">{searchParams.toString()}</span>;
}

// Minimal renderable class shapes — the real usePlayerClassLogic guards its optional
// fields (the deepLink/urlSync tests' fixture convention).
const wizard5e = {
    index: 'wizard',
    name: 'Wizard',
    hit_die: 6,
    class_levels: [{ level: 1, features: [] }],
    subclasses: [],
};

const bard5e = {
    index: 'bard',
    name: 'Bard',
    hit_die: 8,
    class_levels: [{ level: 1, features: [] }],
    subclasses: [],
};

describe('PlayerClasses — 5e single-expansion sync (dual-expansion regression)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useRuleVersionState.ruleVersion = '5e';
        useVersionedDataState.data = [wizard5e, bard5e];
        useVersionedDataState.loading = false;
    });

    const renderAt = (path = '/rules/classes') =>
        render(
            <MemoryRouter initialEntries={[path]}>
                <PlayerClasses />
                <UrlParamsProbe />
            </MemoryRouter>
        );

    const activeCardIds = () =>
        Array.from(document.querySelectorAll('.player-class-page .card.active')).map((card) => card.id);
    const mountedBodies = () =>
        document.querySelectorAll('.player-class-page .card.active .card-body').length;

    const clickCardHeader = (name) => {
        fireEvent.click(screen.getByText(name, { selector: '.card-title' }).closest('.card-header'));
    };

    it.each([
        { label: 'click-expanded first card', path: '/rules/classes', preExpand: 'Wizard' },
        { label: 'cold deep link', path: '/rules/classes?index=wizard' },
    ])('one .card.active matching ?index= through expand → switch → toggle-off ($label)', ({ path, preExpand }) => {
        renderAt(path);
        if (preExpand) clickCardHeader(preExpand);
        expect(activeCardIds()).toEqual(['wizard']);
        expect(screen.getByTestId('url-search')).toHaveTextContent('index=wizard');

        // Switch: pre-fix ['wizard', 'bard'] — both bodies mounted while ?index= named one card.
        clickCardHeader('Bard');

        expect(activeCardIds()).toEqual(['bard']);
        expect(screen.getByTestId('url-search')).toHaveTextContent('index=bard');
        expect(mountedBodies()).toBe(1);
        expect(document.querySelector('#wizard .card-body')).toBeNull();
        expect(document.querySelector('#bard .card-body')).not.toBeNull();

        // Toggle the current card off: the URL clears AND every body unmounts —
        // the stale-card direction of the divergence (pre-fix, toggling the stale
        // card wiped the URL while the current card stayed expanded).
        clickCardHeader('Bard');

        expect(screen.getByTestId('url-search').textContent).toBe('');
        expect(activeCardIds()).toEqual([]);
        expect(mountedBodies()).toBe(0);
    });
});