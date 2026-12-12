import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useSearchParams } from 'react-router-dom';
import MagicItems from './MagicItems';

// Share-link parity (2026-12-12 run 51 backlog): the magic-items lane gained
// the spells lane's shareable-URL contract — URL-param filter loading
// (mount-only, loadMagicItemsFilter), the common FilterShareRow copy
// affordance, and the Reset/Reveal filter-param strip. Mock setup mirrors
// MagicItems.test.jsx (closest sibling) + the EquipmentItems.filterConvergence
// .test.jsx in-memory localStorage store (the lane persists through its
// mount-time change-save effect, so the store asserts the persistence).
const mockMagicItemsState = { data: [], loading: false, error: null, retry: vi.fn() };

vi.mock('../../data/dataServiceHooks', () => ({
    useMagicItems: vi.fn(() => mockMagicItemsState),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

vi.mock('../../utils/localStorage', async (importOriginal) => {
    // importOriginal + selective overrides: the REAL sanitizeFilter/keys flow
    // through; only the storage functions are replaced, routing to the mock
    // store (playbook recipe).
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
        getLocalStorageList: vi.fn((key) => {
            const value = getLocalStorageItem(key);
            return Array.isArray(value) ? value : [];
        }),
        setLocalStorageItem: vi.fn((key, value) => { store[key] = value; }),
        __resetStore: resetStore,
        __getMockStore: () => store,
    };
});

vi.mock('../common/MagicItemCard', () => ({
    default: vi.fn(({ magicItem, onExpand }) => (
        <div id={magicItem?.index} className="card" data-testid={`magic-item-card-${magicItem?.index}`}>
            <span>{magicItem?.name}</span>
            {/* Expand-button convention (MagicItems.test.jsx): drives the
                lane's onExpand(expanded) toggle for the ?index= merge tests. */}
            <button data-testid={`expand-${magicItem?.index}`} onClick={() => onExpand(true)}>Expand</button>
            <button data-testid={`collapse-${magicItem?.index}`} onClick={() => onExpand(false)}>Collapse</button>
        </div>
    )),
}));

vi.mock('../common/MagicItemSections', () => ({
    default: {},
}));

vi.mock('../adapters/magicItemAdapters', () => ({
    normalizeMagicItem: vi.fn((item) => item),
}));

vi.mock('../2024/magic-items/MagicItems2024FilterForm', () => ({
    default: vi.fn(({ filter }) => (
        <div data-testid="filter-form-2024">
            {/* The real form renders controlled inputs/seles from these values;
                exposing them lets the lane tests assert the loaded filter the
                form reflects (URL-param load + legacy normalization). */}
            <span data-testid="name-value">{filter.name}</span>
            <span data-testid="rarity-value">{filter.rarity}</span>
            <span data-testid="bookmarked-value">{filter.bookmarked}</span>
        </div>
    )),
}));

const localStorageModule = await import('../../utils/localStorage');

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

const mockMagicItems = [
    { index: 'sword', name: 'Sword of Sharpness', rarity: 'very rare', type: 'Weapon', requiresAttunement: true },
    { index: 'potion', name: 'Potion of Healing', rarity: 'common', type: 'Potion', requiresAttunement: false },
    { index: 'rope', name: 'Rope of Climbing', rarity: 'common', type: 'Wondrous Item', requiresAttunement: false },
];

const writeText = vi.fn();
const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
const setClipboard = (value) => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value });
};

const renderLane = (url) =>
    render(
        <MemoryRouter initialEntries={[url]}>
            <MagicItems />
            <UrlParamsProbe />
        </MemoryRouter>
    );

const urlParams = () => new URLSearchParams(screen.getByTestId('url-params').textContent);
const cardIds = () => screen.queryAllByTestId(/^magic-item-card-/).map((el) => el.id);

describe('MagicItems — share-link parity', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        mockMagicItemsState.data = mockMagicItems;
        mockMagicItemsState.loading = false;
        mockMagicItemsState.error = null;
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
            localStorageModule.__getMockStore().magicItemsFilter = {
                bookmarked: 'All', attunement: 'All', name: 'sword', rarity: 'All', type: 'All'
            };

            renderLane('/magic-items?name=rope&rarity=common');

            // The exact matching card set renders ...
            expect(cardIds()).toEqual(['rope']);
            // ... the form inputs reflect the param values ...
            expect(screen.getByTestId('name-value')).toHaveTextContent('rope');
            expect(screen.getByTestId('rarity-value')).toHaveTextContent('common');
            // ... and the lane's unsuffixed shared key persists the SAME values.
            expect(localStorageModule.__getMockStore().magicItemsFilter).toEqual({
                bookmarked: 'All', attunement: 'All', name: 'rope', rarity: 'common', type: 'All'
            });
            expect(localStorageModule.__getMockStore().magicItemsFilter2024).toBeUndefined();
        });

        it('falls back to the saved filter when the URL carries no filter params', () => {
            localStorageModule.__getMockStore().magicItemsFilter = {
                bookmarked: 'All', attunement: 'All', name: 'sword', rarity: 'All', type: 'All'
            };

            renderLane('/magic-items?index=sword');

            expect(cardIds()).toEqual(['sword']);
            expect(screen.getByTestId('name-value')).toHaveTextContent('sword');
        });

        // The legacy 'Bookmarked' literal passes the URL clamp — the lane's
        // load path owns normalizing it to 'true' (Bookmarked Only meaning).
        it("normalizes the legacy 'Bookmarked' URL value to 'true' and persists it", () => {
            localStorageModule.__getMockStore().magicItemsBookmarked = ['potion'];

            renderLane('/magic-items?bookmarked=Bookmarked');

            expect(cardIds()).toEqual(['potion']);
            expect(screen.getByTestId('bookmarked-value')).toHaveTextContent('true');
            expect(localStorageModule.__getMockStore().magicItemsFilter.bookmarked).toBe('true');
        });

        // ad7bc95 parity at the lane level: a bogus enum clamps to the lane
        // default — the default card set renders, the form shows the default,
        // and the persisted key holds the clamped value.
        it('clamps a bogus rarity param to the lane default', () => {
            renderLane('/magic-items?rarity=Bogus');

            expect(cardIds()).toEqual(['sword', 'potion', 'rope']);
            expect(screen.getByTestId('rarity-value')).toHaveTextContent('All');
            expect(localStorageModule.__getMockStore().magicItemsFilter.rarity).toBe('All');
        });
    });

    describe('share row', () => {
        it('copies the shareable URL carrying every filter param key and shows "Link copied"', async () => {
            // Seed the bookmark so the URL filter matches a card — a zero-match
            // render would put EmptyFilterState's role=status ahead of the
            // "Link copied" status in findByRole's first-match resolution.
            localStorageModule.__getMockStore().magicItemsBookmarked = ['rope'];

            renderLane('/magic-items?name=rope&bookmarked=true');

            fireEvent.click(screen.getByRole('button', { name: /copy link/i }));

            // All 5 MAGIC_ITEM_FILTER_PARAM_KEYS in share order, enum axes as
            // 'All' (never empty strings), correct pathname base, no ?index=.
            expect(writeText).toHaveBeenCalledWith(
                `${window.location.origin}${window.location.pathname}?name=rope&rarity=All&type=All&attunement=All&bookmarked=true`
            );
            expect(await screen.findByRole('status')).toHaveTextContent('Link copied');
        });
    });

    // 2026-12-12 run-60 backlog: expand/collapse write through the shared
    // cardIndexParams updater — expand MERGES ?index= into the existing
    // params (a share-link filter survives), collapse strips ONLY ?index=
    // (the filter params remain), and an index-only collapse lands clean.
    describe('expand/collapse ?index= merge', () => {
        it('expand MERGES ?index= into the existing filter params', () => {
            renderLane('/magic-items?name=rope');

            expect(cardIds()).toEqual(['rope']);
            fireEvent.click(screen.getByTestId('expand-rope'));

            expect(urlParams().toString()).toBe('name=rope&index=rope');
        });

        it('collapse strips ONLY ?index= — the filter params remain', () => {
            renderLane('/magic-items?name=rope&index=rope');

            fireEvent.click(screen.getByTestId('collapse-rope'));

            expect(urlParams().toString()).toBe('name=rope');
            expect(cardIds()).toEqual(['rope']);
        });

        it('collapsing an index-only URL lands on a clean param set', () => {
            renderLane('/magic-items?index=rope');

            fireEvent.click(screen.getByTestId('collapse-rope'));

            expect(screen.getByTestId('url-params')).toHaveTextContent('');
        });
    });

    describe('Reset/Reveal param stripping', () => {
        it('Reset strips the URL filter params and preserves ?index=', () => {
            // Dead index + zero-match name filter => EmptyFilterState WITH the
            // dead ?index= still in the URL (the Spells.test.jsx shape).
            renderLane('/magic-items?name=zzqx&index=zzqx-nonexistent');

            expect(screen.getByRole('button', { name: /reset filters/i })).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

            // Defaults restored ...
            expect(cardIds()).toEqual(['sword', 'potion', 'rope']);
            // ... every filter param gone, the expansion param survives ...
            expect(urlParams().get('index')).toBe('zzqx-nonexistent');
            expect(urlParams().get('name')).toBeNull();
            // ... and the reset persists the defaults.
            expect(localStorageModule.__getMockStore().magicItemsFilter).toEqual({
                bookmarked: 'All', attunement: 'All', name: '', rarity: 'All', type: 'All'
            });
        });

        // The no-churn guard (handler-locked in magicItemFilterUrl.test.js):
        // a typed-filter Reset on a clean address bar must not push a history
        // entry — the URL stays byte-identical.
        it('leaves a clean URL untouched on a typed-filter Reset (no history churn)', () => {
            localStorageModule.__getMockStore().magicItemsFilter = {
                bookmarked: 'All', attunement: 'All', name: 'zzqx', rarity: 'All', type: 'All'
            };

            renderLane('/magic-items');

            expect(screen.getByRole('button', { name: /reset filters/i })).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

            expect(cardIds()).toEqual(['sword', 'potion', 'rope']);
            expect(screen.getByTestId('url-params')).toHaveTextContent('');
        });

        it('Reveal strips the URL filter params too — ?index= preserved', () => {
            // The URL carries the filter params that hide the target — the
            // live deep-link shape behind the notice.
            renderLane('/magic-items?index=potion&name=zzqx');

            expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();
            fireEvent.click(screen.getByTestId('deep-link-reveal'));

            // Target revealed under the reset filter ...
            expect(cardIds()).toContain('potion');
            // ... the hiding filter param is gone ...
            expect(urlParams().get('name')).toBeNull();
            // ... and the expansion param survives.
            expect(urlParams().get('index')).toBe('potion');
        });
    });
});