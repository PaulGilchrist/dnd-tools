import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useSearchParams } from 'react-router-dom';
import PlayerClasses from './PlayerClasses';

// Regression lock for bug-classes-5e-dual-expansion-stale-state: the 5e PlayerClass
// card kept isExpanded in usePlayerClassLogic seeded ONCE from the expand prop with
// no prop-sync (SpellCard/MagicItemCard carry the sync effect), so card-to-card
// switching left the PREVIOUS card expanded — two `.card.active` bodies mounted while
// ?index= named one card, and toggling the stale card off wiped the URL while the
// current card stayed expanded (divergence in both directions). Contract locked here:
// the lane URL is the single-expansion source of truth — at most one `.card.active`
// with a mounted body at any time, matching ?index=.
// Convention: REAL child tree + mocked data/hooks/scroll (PlayerClasses.urlSync.test.jsx).

const useVersionedDataState = { data: [], loading: false };
const useRuleVersionState = { ruleVersion: '5e' };

vi.mock('../../../hooks/useVersionedData', () => ({
    useVersionedData: vi.fn(() => useVersionedDataState),
}));

vi.mock('../../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => useRuleVersionState),
}));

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

    it('Flow A: expanding a second class collapses the first — one .active matching the URL', () => {
        renderAt();
        clickCardHeader('Wizard');
        expect(activeCardIds()).toEqual(['wizard']);
        expect(screen.getByTestId('url-search')).toHaveTextContent('index=wizard');

        clickCardHeader('Bard');

        // Pre-fix: ['wizard', 'bard'] — both bodies mounted while ?index= named one card.
        expect(activeCardIds()).toEqual(['bard']);
        expect(screen.getByTestId('url-search')).toHaveTextContent('index=bard');
        expect(mountedBodies()).toBe(1);
        expect(document.querySelector('#wizard .card-body')).toBeNull();
        expect(document.querySelector('#bard .card-body')).not.toBeNull();
    });

    it('Flow C: toggling the current card off clears the URL AND unmounts every body', () => {
        renderAt();
        clickCardHeader('Wizard');
        clickCardHeader('Bard');
        expect(activeCardIds()).toEqual(['bard']);

        clickCardHeader('Bard');

        expect(screen.getByTestId('url-search').textContent).toBe('');
        expect(activeCardIds()).toEqual([]);
        expect(mountedBodies()).toBe(0);
    });

    it('Flow B: a cold deep link switches cleanly to the clicked card', () => {
        renderAt('/rules/classes?index=wizard');
        expect(activeCardIds()).toEqual(['wizard']);

        clickCardHeader('Bard');

        expect(activeCardIds()).toEqual(['bard']);
        expect(screen.getByTestId('url-search')).toHaveTextContent('index=bard');
    });

    it('a cold deep link still mounts the target expanded (the sync effect must not fight the initializer)', () => {
        renderAt('/rules/classes?index=bard');

        expect(activeCardIds()).toEqual(['bard']);
        expect(document.querySelector('#bard .card-body')).not.toBeNull();
    });
});