// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MagicItems from './MagicItems';

// Core lane behaviors: rendering, filtering, bookmarks, deep links.
// Specialized sibling lane files own Back/Forward (MagicItems.backNav*.
// test.jsx), share URLs (MagicItems.shareUrl.test.jsx), the empty-state
// Reset flow (MagicItems.emptyState.test.jsx), and fetch errors
// (MagicItems.dataError.test.jsx) — do not duplicate them here.

// Mock state objects so we can change return values between tests
const mockMagicItemsState = { data: [], loading: false };
const mockScrollIntoView = vi.fn();
const mockGetLocalStorageItem = vi.fn();
const mockSetLocalStorageItem = vi.fn();

vi.mock('../../data/dataServiceHooks', () => ({
    useMagicItems: vi.fn(() => mockMagicItemsState),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: (...args) => mockScrollIntoView(...args),
}));

vi.mock('../../utils/localStorage', async (importOriginal) => {
    // importOriginal + selective overrides: the REAL sanitizeFilter/keys flow
    // through so hand-mirrored copies can't go stale; only the storage
    // functions are replaced, delegating to the module-scope vi.fn instances
    // the tests drive.
    const actual = await importOriginal();
    return {
        ...actual,
        getLocalStorageItem: (...args) => mockGetLocalStorageItem(...args),
        // Delegates to the SAME mocked getLocalStorageItem so the tests'
        // mockReturnValue overrides flow through — playbook recipe.
        // Mirrors the real implementation: array passthrough, wrong-type -> []
        getLocalStorageList: (...args) => {
            const value = mockGetLocalStorageItem(...args);
            return Array.isArray(value) ? value : [];
        },
        setLocalStorageItem: (...args) => mockSetLocalStorageItem(...args),
    };
});

vi.mock('../common/MagicItemCard', () => ({
    default: vi.fn(({ magicItem, expand, onExpand, onBookmarkChange }) => (
        // id + active class mirror the real MagicItemCard contract: the card
        // element carries id={magicItem.index} and toggles .active with expand
        // — the list wrapper must not duplicate the id (id-uniqueness
        // regression lock, docs/test-setup-playbook.md).
        <div id={magicItem?.index} className={expand ? 'card active' : 'card'} data-testid={`magic-item-card-${magicItem?.index}`}>
            <span>{magicItem?.name}</span>
            <button
                data-testid={`bookmark-${magicItem?.index}`}
                onClick={() => onBookmarkChange(magicItem?.index, !magicItem?.bookmarked)}
            >
                {magicItem?.bookmarked ? 'Unbookmark' : 'Bookmark'}
            </button>
            <button
                data-testid={`expand-${magicItem?.index}`}
                onClick={() => onExpand(!expand)}
            >
                {expand ? 'Collapse' : 'Expand'}
            </button>
        </div>
    )),
}));

vi.mock('../common/MagicItemSections', () => ({
    default: { ChargeSystem: vi.fn(() => null) },
}));

vi.mock('../adapters/magicItemAdapters', () => ({
    normalizeMagicItem: vi.fn((item) => item),
}));

vi.mock('../2024/magic-items/MagicItems2024FilterForm', () => ({
    default: vi.fn(({ filter, setFilter }) => (
        <div data-testid="filter-form-2024">
            <input
                data-testid="name-filter-2024"
                value={filter.name}
                onChange={(e) => setFilter({ ...filter, name: e.target.value })}
            />
            {/* The real form renders a bookmarked <select> from this value;
                exposing it lets lane tests assert the loaded/normalized
                filter value the select would display. */}
            <span data-testid="bookmarked-value">{filter.bookmarked}</span>
        </div>
    )),
}));

describe('MagicItems', () => {
    const mockMagicItems = [
        {
            index: 'item1',
            name: 'Sword of Sharpness',
            rarity: 'very rare',
            type: 'Weapon',
            requiresAttunement: true,
            bookmarked: false,
        },
        {
            index: 'item2',
            name: 'Potion of Healing',
            rarity: 'common',
            type: 'Potion',
            requiresAttunement: false,
            bookmarked: true,
        },
    ];

    const savedFilter = (overrides) => ({
        bookmarked: 'All',
        attunement: 'All',
        name: '',
        rarity: 'All',
        type: 'All',
        ...overrides,
    });

    beforeEach(() => {
        vi.clearAllMocks();
        mockMagicItemsState.data = [];
        mockMagicItemsState.loading = false;
        mockGetLocalStorageItem.mockReturnValue(null);
    });

    const renderWithRouter = (component, initialEntries) =>
        render(<MemoryRouter initialEntries={initialEntries}>{component}</MemoryRouter>);

    it('shows loading message when loading', () => {
        mockMagicItemsState.loading = true;
        renderWithRouter(<MagicItems />);
        expect(screen.getByText('Loading magic items...')).toBeInTheDocument();
    });

    it('renders the filter form and one card per item', () => {
        mockMagicItemsState.data = mockMagicItems;
        renderWithRouter(<MagicItems />);
        expect(screen.getByTestId('filter-form-2024')).toBeInTheDocument();
        expect(screen.getByTestId('magic-item-card-item1')).toBeInTheDocument();
        expect(screen.getByTestId('magic-item-card-item2')).toBeInTheDocument();
    });

    it('renders each item index exactly once as a DOM id (card carries it; wrapper must not duplicate)', () => {
        mockMagicItemsState.data = mockMagicItems;
        renderWithRouter(<MagicItems />);
        // Regression lock: the list wrapper and the inner MagicItemCard
        // used to share id=<index> (duplicate nested DOM ids — invalid
        // HTML; the same class d83b305 cleaned in spells/monsters/
        // equipment). Only the card carries the id now, so each index
        // must appear exactly once — re-adding a wrapper id flips the
        // count to 2 and fails.
        expect(document.querySelectorAll('#item1')).toHaveLength(1);
        expect(document.querySelectorAll('#item2')).toHaveLength(1);
    });

    it('clicking Expand activates the card and scrolls to it', async () => {
        mockMagicItemsState.data = mockMagicItems;
        renderWithRouter(<MagicItems />);
        fireEvent.click(screen.getByTestId('expand-item1'));
        // Cross-lane-safe expansion read (docs/test-setup-playbook.md):
        // find the expanded card via .card.active and read the id OFF it.
        const activeCard = document.querySelector('.card.active');
        expect(activeCard).not.toBeNull();
        expect(activeCard.id).toBe('item1');
        await waitFor(() => expect(mockScrollIntoView).toHaveBeenCalledWith('item1'));
    });

    it('typing a name narrows the list to case-insensitive matches', () => {
        mockMagicItemsState.data = mockMagicItems;
        renderWithRouter(<MagicItems />);
        fireEvent.change(screen.getByTestId('name-filter-2024'), { target: { value: 'SWORD' } });
        expect(screen.getByTestId('magic-item-card-item1')).toBeInTheDocument();
        expect(screen.queryByTestId('magic-item-card-item2')).not.toBeInTheDocument();
    });

    it('rarity filter is case-insensitive across 5e and 2024 casings', () => {
        mockMagicItemsState.data = [
            ...mockMagicItems,
            {
                index: 'item3',
                name: 'Ring of Warmth',
                rarity: 'Common',
                type: 'Ring',
                requiresAttunement: false,
                bookmarked: false,
            },
        ];
        // Persisted mixed-case rarity (both "common" and "Common" must match;
        // "very rare" must not)
        mockGetLocalStorageItem.mockImplementation((key) =>
            key === 'magicItemsFilter' ? savedFilter({ rarity: 'COMMON' }) : null
        );
        renderWithRouter(<MagicItems />);
        expect(screen.getByTestId('magic-item-card-item2')).toBeInTheDocument();
        expect(screen.getByTestId('magic-item-card-item3')).toBeInTheDocument();
        expect(screen.queryByTestId('magic-item-card-item1')).not.toBeInTheDocument();
    });

    // Regression (F9 follow-on, 🔴 #4 run1#44 — same class as the fixed
    // MonsterCard type-less crash): the lane filter runs over the FULL item
    // list, so a type-less item must not crash the `magicItem.type
    // .toLowerCase()` comparison. The predicate's type guard (present since
    // dd82d30) excludes type-less items from an active type filter —
    // never a match — while keeping them visible under 'All'. This locks
    // those semantics (render must not throw; exclusion + unfiltered
    // visibility).
    it('excludes a type-less item from an active type filter without crashing', () => {
        mockMagicItemsState.data = [
            ...mockMagicItems,
            // Type key absent entirely
            { index: 'item3', name: 'Nameless Rod', rarity: 'common', requiresAttunement: false, bookmarked: false },
            // Type present but null
            { index: 'item4', name: 'Null-Type Orb', rarity: 'common', type: null, requiresAttunement: false, bookmarked: false },
        ];
        // Persisted active type filter (loaded through the real sanitizeFilter)
        mockGetLocalStorageItem.mockImplementation((key) =>
            key === 'magicItemsFilter' ? savedFilter({ type: 'Weapon' }) : null
        );

        // The filter pass runs during render — a type-less item would throw
        // a TypeError straight out of render.
        expect(() => renderWithRouter(<MagicItems />)).not.toThrow();
        // The Weapon match stays; the Potion mismatch and BOTH type-less
        // items are excluded (type-less never matches an active type filter)
        expect(screen.getByTestId('magic-item-card-item1')).toBeInTheDocument();
        expect(screen.queryByTestId('magic-item-card-item2')).not.toBeInTheDocument();
        expect(screen.queryByTestId('magic-item-card-item3')).not.toBeInTheDocument();
        expect(screen.queryByTestId('magic-item-card-item4')).not.toBeInTheDocument();
    });

    it('keeps a type-less item visible when the type filter is inactive', () => {
        mockMagicItemsState.data = [
            ...mockMagicItems,
            { index: 'item3', name: 'Nameless Rod', rarity: 'common', requiresAttunement: false, bookmarked: false },
        ];

        renderWithRouter(<MagicItems />);

        // Default filter (type 'All'): the type-less item renders like any
        // other — exclusion is scoped to an ACTIVE type filter
        expect(screen.getByTestId('magic-item-card-item3')).toBeInTheDocument();
        expect(screen.getByTestId('magic-item-card-item1')).toBeInTheDocument();
        expect(screen.getByTestId('magic-item-card-item2')).toBeInTheDocument();
    });

    // Saved-filter LOADING is covered behaviorally by the deep-link describe
    // below (a persisted name filter demonstrably narrows the list). What
    // stays here is bookmark loading and the wrong-type corruption guard.
    describe('localStorage persistence', () => {
        beforeEach(() => {
            mockMagicItemsState.data = mockMagicItems;
            mockMagicItemsState.loading = false;
        });

        it('loads saved bookmarked indexes and renders bookmark state', () => {
            mockGetLocalStorageItem.mockImplementation((key) =>
                key === 'magicItemsBookmarked' ? ['item1'] : null
            );

            renderWithRouter(<MagicItems />);

            expect(screen.getByTestId('bookmark-item1')).toHaveTextContent('Unbookmark');
            expect(screen.getByTestId('bookmark-item2')).toHaveTextContent('Bookmark');
        });

        // Regression: bug-localstorage-list-corruption-no-array-guard — a
        // wrong-type stored bookmarks value (bare JSON string) must be
        // rejected at read time, never character-spread on first mutation.
        it('ignores a wrong-type bookmarked value (bare string) on init and writes a clean array on mutation', () => {
            mockGetLocalStorageItem.mockImplementation((key) =>
                key === 'magicItemsBookmarked' ? 'item1' : null
            );

            renderWithRouter(<MagicItems />);

            // item1 must NOT boot as bookmarked (String.includes substring match)
            expect(screen.getByTestId('bookmark-item1')).toHaveTextContent('Bookmark');

            fireEvent.click(screen.getByTestId('bookmark-item2'));

            // Clean array — not the character-spread of the stored string
            expect(mockSetLocalStorageItem).toHaveBeenCalledWith('magicItemsBookmarked', ['item2']);
        });
    });

    it('expands and scrolls to the ?index= target when data is available', async () => {
        mockMagicItemsState.data = mockMagicItems;
        renderWithRouter(<MagicItems />, ['/magic-items?index=item1']);

        await waitFor(() => {
            expect(mockScrollIntoView).toHaveBeenCalledWith('item1');
        });
        const activeCard = document.querySelector('.card.active');
        expect(activeCard).not.toBeNull();
        expect(activeCard.id).toBe('item1');
    });

    // Regression: deep links ignored active filters — a persisted filter that
    // excluded the ?index= target made the deep link a silent no-op. The lane
    // must now render a notice with a user-initiated reveal action.
    describe('deep-link hidden by filters notice', () => {
        beforeEach(() => {
            mockMagicItemsState.data = mockMagicItems;
            mockMagicItemsState.loading = false;
        });

        it('shows a notice when a persisted filter excludes the ?index= target', () => {
            mockGetLocalStorageItem.mockImplementation((key) =>
                key === 'magicItemsFilter' ? savedFilter({ name: 'potion' }) : null
            );

            renderWithRouter(<MagicItems />, ['/magic-items?index=item1']);
            const notice = screen.getByTestId('deep-link-hidden-notice');
            expect(notice).toHaveTextContent('Sword of Sharpness');
            // The target is NOT rendered while hidden — the notice replaces
            // the former silent no-op
            expect(screen.queryByTestId('magic-item-card-item1')).not.toBeInTheDocument();
        });

        it('renders no notice when the target passes the filter or does not exist', () => {
            // Target passes the persisted filter
            mockGetLocalStorageItem.mockImplementation((key) =>
                key === 'magicItemsFilter' ? savedFilter({ name: 'sword' }) : null
            );
            let view = renderWithRouter(<MagicItems />, ['/magic-items?index=item1']);
            expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
            expect(screen.getByTestId('magic-item-card-item1')).toBeInTheDocument();
            view.unmount();

            // Index param names an item that is not in the dataset
            view = renderWithRouter(<MagicItems />, ['/magic-items?index=nonexistent_item']);
            expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
            view.unmount();

            // No index param at all
            view = renderWithRouter(<MagicItems />, ['/magic-items']);
            expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
        });

        it('reveal resets the filter, scrolls to the target, and persists the reset (user-initiated)', async () => {
            mockGetLocalStorageItem.mockImplementation((key) =>
                key === 'magicItemsFilter' ? savedFilter({ name: 'potion' }) : null
            );

            renderWithRouter(<MagicItems />, ['/magic-items?index=item1']);
            expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();

            // Let the mount-time deep-link scroll no-op land, then clear so
            // the post-reveal assertion isolates the reveal-triggered scroll.
            await waitFor(() => expect(mockScrollIntoView).toHaveBeenCalled());
            mockScrollIntoView.mockClear();

            fireEvent.click(screen.getByTestId('deep-link-reveal'));

            // Notice gone: the target now passes the reset filter and renders
            expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
            expect(screen.getByTestId('magic-item-card-item1')).toBeInTheDocument();
            await waitFor(() => expect(mockScrollIntoView).toHaveBeenCalledWith('item1'));
            // The user-initiated reset is what gets persisted — filters were
            // NOT silently rewritten on load
            expect(mockSetLocalStorageItem).toHaveBeenCalledWith('magicItemsFilter', expect.objectContaining({ name: '' }));
        });

        it('suppresses the empty state while the notice shows — the zero-match filter also hides the target', () => {
            // Hides item1 AND matches nothing
            mockGetLocalStorageItem.mockImplementation((key) =>
                key === 'magicItemsFilter' ? savedFilter({ name: 'zzqx' }) : null
            );

            renderWithRouter(<MagicItems />, ['/magic-items?index=item1']);

            // Exactly one reset affordance: the notice's Reveal (pre-fix,
            // EmptyFilterState rendered alongside it).
            expect(screen.getByTestId('deep-link-hidden-notice')).toBeInTheDocument();
            expect(screen.queryByText('No magic items match your filters')).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: /reset filters/i })).not.toBeInTheDocument();
        });

        it('renders the empty state for a zero-match filter with no deep-link target (suppression is notice-conditional)', () => {
            mockGetLocalStorageItem.mockImplementation((key) =>
                key === 'magicItemsFilter' ? savedFilter({ name: 'zzqx' }) : null
            );

            renderWithRouter(<MagicItems />, ['/magic-items']);

            expect(screen.queryByTestId('deep-link-hidden-notice')).not.toBeInTheDocument();
            expect(screen.getByText('No magic items match your filters')).toBeInTheDocument();
        });
    });

    describe('bookmarks', () => {
        beforeEach(() => {
            mockMagicItemsState.data = mockMagicItems;
            mockMagicItemsState.loading = false;
        });

        it('bookmarking an item appends its index to the stored list', () => {
            mockGetLocalStorageItem.mockImplementation((key) =>
                key === 'magicItemsBookmarked' ? ['item2'] : null
            );

            renderWithRouter(<MagicItems />);

            fireEvent.click(screen.getByTestId('bookmark-item1'));

            expect(mockSetLocalStorageItem).toHaveBeenCalledWith('magicItemsBookmarked', ['item2', 'item1']);
            expect(screen.getByTestId('bookmark-item1')).toHaveTextContent('Unbookmark');
        });

        it('unbookmarking removes the index from the stored list', () => {
            mockGetLocalStorageItem.mockImplementation((key) =>
                key === 'magicItemsBookmarked' ? ['item1', 'item2'] : null
            );

            renderWithRouter(<MagicItems />);

            fireEvent.click(screen.getByTestId('bookmark-item1'));

            expect(mockSetLocalStorageItem).toHaveBeenCalledWith('magicItemsBookmarked', ['item2']);
            expect(screen.getByTestId('bookmark-item1')).toHaveTextContent('Bookmark');
        });
    });

    // Bookmark-filter option parity (2026-12-09): the lane adopted the
    // monster lane's All / Bookmarked Only / Not Bookmarked vocabulary.
    // These tests drive the predicate through a persisted filter (the
    // filter form is mocked here; the option set itself is locked in
    // MagicItems2024FilterForm.test.jsx and bookmarkedFilter.test.js).
    describe('bookmarked filter option parity', () => {
        const itemFilter = (bookmarked) => savedFilter({ bookmarked });

        beforeEach(() => {
            mockMagicItemsState.data = mockMagicItems;
        });

        it.each([
            ['All', ['item1', 'item2']],
            ['true', ['item2']],
            ['false', ['item1']],
        ])('bookmarked filter "%s" shows exactly %j (bookmarks loaded from storage)', (bookmarked, shown) => {
            mockGetLocalStorageItem.mockImplementation((key) => {
                if (key === 'magicItemsFilter') return itemFilter(bookmarked);
                if (key === 'magicItemsBookmarked') return ['item2'];
                return null;
            });

            renderWithRouter(<MagicItems />);

            for (const index of ['item1', 'item2']) {
                if (shown.includes(index)) {
                    expect(screen.getByTestId(`magic-item-card-${index}`)).toBeInTheDocument();
                } else {
                    expect(screen.queryByTestId(`magic-item-card-${index}`)).not.toBeInTheDocument();
                }
            }
        });

        it("legacy 'Bookmarked' value loads normalized to 'true' (Bookmarked Only)", () => {
            // Persisted by the pre-parity UI (<option>Bookmarked</option>).
            // The lane normalizes it to 'true' on load, so the filter form's
            // select reads 'true' (Bookmarked Only displayed, not the "All"
            // fallback), the list still shows only bookmarked items, and the
            // normalization is persisted by the mount-time filter save.
            mockGetLocalStorageItem.mockImplementation((key) => {
                if (key === 'magicItemsFilter') return itemFilter('Bookmarked');
                if (key === 'magicItemsBookmarked') return ['item2'];
                return null;
            });

            renderWithRouter(<MagicItems />);

            // Bookmarked Only semantics preserved
            expect(screen.queryByTestId('magic-item-card-item1')).not.toBeInTheDocument();
            expect(screen.getByTestId('magic-item-card-item2')).toBeInTheDocument();
            // The select-facing filter value is the normalized 'true', never
            // the raw legacy value
            expect(screen.getByTestId('bookmarked-value')).toHaveTextContent('true');
            // Normalization persisted
            expect(mockSetLocalStorageItem).toHaveBeenCalledWith(
                'magicItemsFilter',
                expect.objectContaining({ bookmarked: 'true' })
            );
        });
    });

    it('deduplicates items by index', () => {
        mockMagicItemsState.data = [
            { index: 'item1', name: 'Item One', rarity: 'common', type: 'Potion', requiresAttunement: false, bookmarked: false },
            { index: 'item1', name: 'Item One Duplicate', rarity: 'common', type: 'Potion', requiresAttunement: false, bookmarked: false },
            { index: 'item2', name: 'Item Two', rarity: 'rare', type: 'Ring', requiresAttunement: true, bookmarked: false },
        ];

        renderWithRouter(<MagicItems />);

        // Should only show 2 unique items
        expect(screen.getByTestId('magic-item-card-item1')).toBeInTheDocument();
        expect(screen.getByTestId('magic-item-card-item2')).toBeInTheDocument();
        // Only one item1 card should exist
        expect(screen.getAllByTestId('magic-item-card-item1').length).toBe(1);
    });

    it('renders the lane with no cards for empty data', () => {
        mockMagicItemsState.data = [];
        renderWithRouter(<MagicItems />);
        expect(screen.getByTestId('filter-form-2024')).toBeInTheDocument();
        expect(screen.queryAllByTestId(/^magic-item-card-/)).toHaveLength(0);
    });
});

// Lane page heading (2026-12-10 QA backlog — seven lanes printed without a
// page title): the rules-lane .page-header + h1.card-title pattern
// (Conditions.jsx), exactly one h1 carrying the lane's nav title, above the
// filter form AND the item list. The lane is version-shared: the identical
// heading renders under both rule versions.
describe('MagicItems — page heading (one h1 per page)', () => {
    const headingItems = [
        {
            index: 'item1',
            name: 'Sword of Sharpness',
            rarity: 'very rare',
            type: 'Weapon',
            requiresAttunement: true,
            bookmarked: false,
        },
    ];

    beforeEach(() => {
        vi.clearAllMocks();
        mockMagicItemsState.data = headingItems;
        mockMagicItemsState.loading = false;
        mockGetLocalStorageItem.mockReturnValue(null);
    });

    const renderWithRouter = (component) =>
        render(<MemoryRouter>{component}</MemoryRouter>);

    it('renders exactly one h1 with the lane title, above the filter form and the list', () => {
        renderWithRouter(<MagicItems />);

        const headings = document.querySelectorAll('h1');
        expect(headings).toHaveLength(1);
        const heading = headings[0];
        expect(heading).toHaveTextContent('Magic Items');
        expect(heading).toHaveClass('card-title');
        const pageHeader = heading.closest('.page-header');
        expect(pageHeader).not.toBeNull();

        // Document-order lock (jsdom has no geometry — WeaponMastery2024.test.jsx
        // pattern): the header precedes the filter form and the item cards.
        const filterForm = screen.getByTestId('filter-form-2024');
        expect(pageHeader.compareDocumentPosition(filterForm)
            & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        const firstCard = screen.getByTestId('magic-item-card-item1');
        expect(pageHeader.compareDocumentPosition(firstCard)
            & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
});