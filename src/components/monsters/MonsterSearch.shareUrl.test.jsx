import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useSearchParams } from 'react-router-dom';

// Share-link parity (2026-12-12 run 51 backlog): the monsters lane gained
// the spells lane's shareable-URL contract — URL-param filter loading (the
// hook's mount-only searchParams load), the common FilterShareRow copy
// affordance, and the Reset/Reveal filter-param strip. Mock setup mirrors
// MonsterSearch.emptyState.test.jsx (REAL useMonsterFilter hook + an
// in-memory localStorage store so the persistence is asserted end-to-end).
const useMonstersState = { data: [], loading: false, error: null, retry: vi.fn() };

vi.mock('../../data/dataServiceHooks', () => ({
    useMonsters: vi.fn(() => useMonstersState),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// In-memory localStorage stand-in — importOriginal + selective overrides: the
// REAL sanitizeFilter/keys flow through so hand-mirrored copies can't go
// stale; only the storage functions are replaced, routing to the mock store.
vi.mock('../../utils/localStorage', async (importOriginal) => {
    const actual = await importOriginal();
    const store = {};
    function resetStore() { Object.keys(store).forEach((k) => delete store[k]); }
    const getLocalStorageItem = vi.fn((key) => store[key] ?? null);
    return {
        ...actual,
        getLocalStorageItem,
        // Delegates to the SAME mocked getLocalStorageItem so store seeding
        // flows through — playbook recipe. Mirrors the real implementation:
        // array passthrough, wrong-type -> [].
        getLocalStorageList: (key) => {
            const value = getLocalStorageItem(key);
            return Array.isArray(value) ? value : [];
        },
        setLocalStorageItem: vi.fn((key, value) => { store[key] = value; }),
        __resetStore: resetStore,
        __getMockStore: () => store,
    };
});

// Hoisted bookmark list the mock merges into the monsters (the real hook
// merges the monstersBookmarked storage key; the mock keeps the same shape
// so the bookmarked-filter assertions exercise the real predicate).
const { qaBookmarks } = vi.hoisted(() => ({ qaBookmarks: { list: [] } }));

vi.mock('../../hooks/useMonsterBookmarks', () => ({
    useMonsterBookmarks: vi.fn(() => ({
        updateMonstersWithBookmarks: vi.fn((monsters) =>
            (monsters || []).map((monster) => ({ ...monster, bookmarked: qaBookmarks.list.includes(monster.index) }))),
        handleBookmarkChange: vi.fn(),
    })),
}));

vi.mock('../2024/monsters/Monster2024FilterForm', () => ({
    default: vi.fn(({ children }) => <div data-testid="filter-form">{children}</div>),
}));

vi.mock('../2024/monsters/Monster2024FilterControls', () => ({
    default: vi.fn(({ filter }) => (
        <div data-testid="filter-controls">
            {/* The real controls render inputs/selects from these values;
                exposing them lets the lane tests assert the loaded filter
                the form reflects (URL-param load + legacy normalization). */}
            <span data-testid="name-value">{filter.name}</span>
            <span data-testid="type-value">{filter.type}</span>
            <span data-testid="bookmarked-value">{filter.bookmarked}</span>
        </div>
    )),
}));

vi.mock('../2024/monsters/Monster2024List', () => ({
    default: vi.fn(({ monsters }) => (
        // Wrapper testid deliberately NOT prefixed 'monster-' — the
        // monsterIds() queryAllByTestId(/^monster-/) probe must match only
        // the per-monster cards.
        <div data-testid="mock-monster-list">
            {monsters.map((monster) => (
                <div key={monster.index} id={monster.index} data-testid={`monster-${monster.index}`} />
            ))}
        </div>
    )),
}));

vi.mock('./Loading', () => ({
    default: vi.fn(() => <div data-testid="loading">Loading...</div>),
}));

const localStorageModule = await import('../../utils/localStorage');

import MonsterSearch from './MonsterSearch';
import { MONSTER_DEFAULT_FILTER } from '../../hooks/useMonsterFilter';

// URL probe: renders the live search params under MemoryRouter (the Spells
// .test.jsx UrlParamsProbe convention) — entries join as key=value pairs.
function UrlParamsProbe() {
    const [searchParams] = useSearchParams();
    return (
        <div data-testid="url-params">
            {[...searchParams.entries()].map(([key, value]) => `${key}=${value}`).join('&')}
        </div>
    );
}

const mockMonsters = [
    { index: 'goblin', name: 'Goblin', challenge_rating: '1/4', size: 'Small', type: 'Humanoid', xp: 50 },
    { index: 'bear', name: 'Bear', challenge_rating: '1', size: 'Large', type: 'Beast', xp: 200 },
];

const writeText = vi.fn();
const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
const setClipboard = (value) => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value });
};

const renderLane = (url) =>
    render(
        <MemoryRouter initialEntries={[url]}>
            <MonsterSearch />
            <UrlParamsProbe />
        </MemoryRouter>
    );

const urlParams = () => new URLSearchParams(screen.getByTestId('url-params').textContent);
const monsterIds = () => screen.queryAllByTestId(/^monster-/).map((el) => el.id);

describe('MonsterSearch — share-link parity', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        qaBookmarks.list = [];
        useMonstersState.data = mockMonsters;
        useMonstersState.loading = false;
        useMonstersState.error = null;
        writeText.mockReset();
        writeText.mockResolvedValue(undefined);
        setClipboard({ writeText });
    });

    afterEach(() => {
        // Restore the ambient jsdom clipboard value so tests stay independent
        if (clipboardDescriptor) {
            Object.defineProperty(navigator, 'clipboard', clipboardDescriptor);
        } else {
            delete navigator.clipboard;
        }
    });

    describe('URL-param filter loading', () => {
        it('URL params take precedence over the saved filter and persist on mount', () => {
            // A saved filter that would hide the URL target — the URL must win.
            localStorageModule.__getMockStore().monsterFilter = {
                ...MONSTER_DEFAULT_FILTER, name: 'bear'
            };

            renderLane('/monsters/search?name=gob');

            // The exact matching card set renders ...
            expect(monsterIds()).toEqual(['goblin']);
            // ... the form inputs reflect the param value ...
            expect(screen.getByTestId('name-value')).toHaveTextContent('gob');
            // ... and the lane's unsuffixed shared key persists the SAME values
            // (the hook's mount-time save). No version-suffixed key is ever
            // created — the consolidated dataset is version-agnostic.
            expect(localStorageModule.__getMockStore().monsterFilter.name).toBe('gob');
            expect(localStorageModule.__getMockStore().monsterFilter2024).toBeUndefined();
        });

        it('falls back to the saved filter when the URL carries no filter params', () => {
            localStorageModule.__getMockStore().monsterFilter = {
                ...MONSTER_DEFAULT_FILTER, name: 'bear'
            };

            renderLane('/monsters/search?index=bear');

            expect(monsterIds()).toEqual(['bear']);
            expect(screen.getByTestId('name-value')).toHaveTextContent('bear');
        });

        // The legacy 'Bookmarked' literal passes the URL clamp — the hook's
        // load path owns normalizing it to 'true' (Bookmarked Only meaning).
        it("normalizes the legacy 'Bookmarked' URL value to 'true' and persists it", () => {
            qaBookmarks.list = ['bear'];

            renderLane('/monsters/search?bookmarked=Bookmarked');

            expect(monsterIds()).toEqual(['bear']);
            expect(screen.getByTestId('bookmarked-value')).toHaveTextContent('true');
            expect(localStorageModule.__getMockStore().monsterFilter.bookmarked).toBe('true');
        });

        // ad7bc95 parity at the lane level: a bogus enum clamps to the lane
        // default — the default card set renders, the form shows the default,
        // and the persisted key holds the clamped value.
        it('clamps a bogus type param to the lane default', () => {
            renderLane('/monsters/search?type=Bogus');

            expect(monsterIds()).toEqual(['goblin', 'bear']);
            expect(screen.getByTestId('type-value')).toHaveTextContent('All');
            expect(localStorageModule.__getMockStore().monsterFilter.type).toBe('All');
        });

        // Numeric garbage repairs through the URL boundary (sanitizeFilter's
        // Number.isFinite guard) to the lane default.
        it('repairs a garbage numeric param to the lane default', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

            renderLane('/monsters/search?xpMax=abc');

            expect(monsterIds()).toEqual(['goblin', 'bear']);
            expect(localStorageModule.__getMockStore().monsterFilter.xpMax).toBe(155000);
            warn.mockRestore();
        });
    });

    describe('share row', () => {
        it('copies the shareable URL carrying every filter param key and shows "Link copied"', async () => {
            renderLane('/monsters/search?name=goblin&type=Humanoid');

            fireEvent.click(screen.getByRole('button', { name: /copy link/i }));

            // All 8 MONSTER_FILTER_PARAM_KEYS in share order, enum axes as
            // 'All' (never empty strings), numeric axes serialized, correct
            // pathname base, no ?index=.
            expect(writeText).toHaveBeenCalledWith(
                `${window.location.origin}${window.location.pathname}?name=goblin&size=All&type=Humanoid&challengeRatingMin=0&challengeRatingMax=30&xpMin=0&xpMax=155000&bookmarked=All`
            );
            expect(await screen.findByRole('status')).toHaveTextContent('Link copied');
        });
    });

    describe('Reset/Reveal param stripping', () => {
        it('Reset strips the URL filter params and preserves ?index=', () => {
            // Dead index + zero-match name filter => EmptyFilterState WITH the
            // dead ?index= still in the URL (the Spells.test.jsx shape).
            renderLane('/monsters/search?name=zzqx&index=zzqx-nonexistent');

            expect(screen.getByRole('button', { name: /reset filters/i })).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

            // Defaults restored (the hook's change effect persists them) ...
            expect(monsterIds()).toEqual(['goblin', 'bear']);
            expect(localStorageModule.__getMockStore().monsterFilter).toEqual(MONSTER_DEFAULT_FILTER);
            // ... every filter param gone, the expansion param survives ...
            expect(urlParams().get('index')).toBe('zzqx-nonexistent');
            expect(urlParams().get('name')).toBeNull();
        });

        // The no-churn guard (handler-locked in monsterFilterUrl.test.js):
        // a typed-filter Reset on a clean address bar must not push a history
        // entry — the URL stays byte-identical.
        it('leaves a clean URL untouched on a typed-filter Reset (no history churn)', () => {
            localStorageModule.__getMockStore().monsterFilter = {
                ...MONSTER_DEFAULT_FILTER, name: 'zzqx'
            };

            renderLane('/monsters/search');

            expect(screen.getByRole('button', { name: /reset filters/i })).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

            expect(monsterIds()).toEqual(['goblin', 'bear']);
            expect(screen.getByTestId('url-params')).toHaveTextContent('');
        });

        it('Reveal strips the URL filter params too — ?index= preserved', () => {
            // The URL carries the filter params that hide the target — the
            // live deep-link shape behind the notice.
            renderLane('/monsters/search?index=bear&name=zzqx');

            expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();
            fireEvent.click(screen.getByTestId('deep-link-reveal'));

            // Target revealed under the reset filter ...
            expect(monsterIds()).toContain('bear');
            // ... the hiding filter param is gone ...
            expect(urlParams().get('name')).toBeNull();
            // ... and the expansion param survives.
            expect(urlParams().get('index')).toBe('bear');
        });
    });
});