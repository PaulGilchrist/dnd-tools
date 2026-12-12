import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useSearchParams, useNavigate } from 'react-router-dom';

// Back-navigation filter re-apply (2026-12-12 run-53 backlog — sibling-lane
// parity with the spells lane: bug-spells-url-filter-params-not-reapplied-on-
// back / acc4acc). The monsters lane loaded URL filter params MOUNT-ONLY (the
// useMonsterFilter useState initializer), so Reset-from-deep-link → Back left
// the address bar asserting a filter the UI ignored (636-card defaults + empty
// #name) until a manual reload. Mock setup mirrors MonsterSearch.shareUrl.
// .test.jsx (REAL useMonsterFilter hook + store-backed localStorage); the
// FilterControls mock gains a Name input so the typed-filter guard test can
// drive the real updateFilter path.
const useMonstersState = { data: [], loading: false, error: null, retry: vi.fn() };

vi.mock('../../data/dataServiceHooks', () => ({
    useMonsters: vi.fn(() => useMonstersState),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// In-memory localStorage stand-in — importOriginal + selective overrides: the
// REAL sanitizeFilter/keys flow through; only the storage functions are
// replaced, routing to the mock store (playbook recipe).
vi.mock('../../utils/localStorage', async (importOriginal) => {
    const actual = await importOriginal();
    const store = {};
    function resetStore() { Object.keys(store).forEach((k) => delete store[k]); }
    const getLocalStorageItem = vi.fn((key) => store[key] ?? null);
    return {
        ...actual,
        getLocalStorageItem,
        // Delegates to the SAME mocked getLocalStorageItem so store seeding
        // flows through. Mirrors the real implementation: array passthrough,
        // wrong-type -> [].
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
// merges the monstersBookmarked storage key — shareUrl test convention).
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
    default: vi.fn(({ filter, updateFilter }) => (
        <div data-testid="filter-controls">
            <span data-testid="name-value">{filter.name}</span>
            {/* The real controls render the #name input from this value; the
                input lets the typed-filter guard test drive updateFilter. */}
            <input aria-label="Name" value={filter.name} onChange={(event) => updateFilter('name', event.target.value)} />
        </div>
    )),
}));

vi.mock('../2024/monsters/Monster2024List', () => ({
    default: vi.fn(({ monsters }) => (
        // Wrapper testid deliberately NOT prefixed 'monster-' — the
        // monsterIds() queryAllByTestId(/^monster-/ ) probe must match only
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

// UrlParamsProbe: the shareUrl/Spells convention — the live router search
// params rendered beside the lane.
function UrlParamsProbe() {
    const [searchParams] = useSearchParams();
    return (
        <div data-testid="url-params">
            {[...searchParams.entries()].map(([key, value]) => `${key}=${value}`).join('&')}
        </div>
    );
}

// BackProbe: navigate(-1) is exactly what the browser Back button drives
// through the router — the MemoryRouter vehicle for walking the history
// stack the Reset push created.
function BackProbe() {
    const navigate = useNavigate();
    return (
        <button data-testid="back" onClick={() => navigate(-1)}>Back</button>
    );
}

const laneElement = (path) => (
    <MemoryRouter initialEntries={[path]}>
        <MonsterSearch />
        <UrlParamsProbe />
        <BackProbe />
    </MemoryRouter>
);

const urlParams = () => new URLSearchParams(screen.getByTestId('url-params').textContent);
const monsterIds = () => screen.queryAllByTestId(/^monster-/).map((el) => el.id);

const mockMonsters = [
    { index: 'goblin', name: 'Goblin', challenge_rating: '1/4', size: 'Small', type: 'Humanoid', xp: 50 },
    { index: 'bear', name: 'Bear', challenge_rating: '1', size: 'Large', type: 'Beast', xp: 200 },
];

describe('MonsterSearch — Back navigation re-applies the URL filter', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        qaBookmarks.list = [];
        useMonstersState.data = mockMonsters;
        useMonstersState.loading = false;
        useMonstersState.error = null;
    });

    it('Reset-from-deep-link then Back re-applies the URL filter (zero matches, empty state, input echo)', () => {
        render(laneElement('/monsters/search?name=zzqx'));

        // Mount: the URL filter is applied — zero matches render the empty
        // state and the form reflects the param value.
        expect(monsterIds()).toEqual([]);
        expect(screen.getByRole('status')).toHaveTextContent('No monsters match your filters');
        expect(screen.getByTestId('name-value')).toHaveTextContent('zzqx');

        // Reset: defaults restored AND the stripped URL pushed as a NEW
        // history entry (the Back target only exists because Reset created it).
        fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
        expect(monsterIds()).toEqual(['goblin', 'bear']);
        expect(urlParams().get('name')).toBeNull();

        // Back: the param-carrying entry returns ...
        fireEvent.click(screen.getByTestId('back'));
        expect(urlParams().get('name')).toBe('zzqx');

        // ... and the URL filter is RE-APPLIED to the lane state (pre-fix: the
        // UI kept the reset defaults — the full roster rendered with an empty
        // #name while the address bar asserted the filter, until a manual reload).
        expect(monsterIds()).toEqual([]);
        expect(screen.getByRole('status')).toHaveTextContent('No monsters match your filters');
        expect(screen.getByTestId('name-value')).toHaveTextContent('zzqx');
        // The re-apply persists like any filter change — the lane's unsuffixed
        // shared key mirrors the UI (storage is the URL's mirror, not its rival).
        expect(localStorageModule.__getMockStore().monsterFilter.name).toBe('zzqx');
    });

    // The hasFilterParams gate + searchParams-keyed deps: the typed-filter
    // path never carries URL params, so a typed edit after a deep link must
    // drive the list live — the stale URL param never wins over the typing.
    it('typing a name after a URL deep link updates the list live — the effect does not fight the typed path', () => {
        render(laneElement('/monsters/search?name=zzqx'));
        expect(screen.getByRole('status')).toHaveTextContent('No monsters match your filters');

        fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'gob' } });

        expect(monsterIds()).toEqual(['goblin']);
        expect(screen.getByTestId('name-value')).toHaveTextContent('gob');
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        // The typing persists ...
        expect(localStorageModule.__getMockStore().monsterFilter.name).toBe('gob');
        // ... while the stale URL param stays put (typing never rewrites it,
        // and the re-apply effect never re-fires on an unchanged location).
        expect(urlParams().get('name')).toBe('zzqx');
    });

    // Idempotency lock for the equality bail-out: the mount load already
    // applied the URL filter, so the effect must not re-set state — a second
    // setFilter would re-run the hook's save effect and double the mount write.
    it('a param-carrying mount applies the URL filter exactly once (equality bail-out — no churn)', () => {
        render(laneElement('/monsters/search?name=zzqx'));

        const writes = localStorageModule.setLocalStorageItem.mock.calls.filter(([key]) => key === 'monsterFilter');
        expect(writes).toHaveLength(1); // the hook's mount-time save effect, once
    });
});
