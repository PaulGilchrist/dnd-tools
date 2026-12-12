import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, useSearchParams, useNavigate } from 'react-router-dom';

// Back/Forward card-expansion sync (2026-12-12 run-61 backlog): the URL IS
// the source of truth for expansion — the lane DERIVES shownCard from ?index=
// (shared cardIndexFromParams) instead of copying it into useState, so Back
// onto a param-less entry COLLAPSES the expanded card and Back/Forward onto
// an ?index= entry EXPANDS the target (parity with the spells/monsters lanes,
// which always derived it). Pre-fix the useState copy diverged from the
// address bar: Back left the card expanded with no ?index= in the URL.
// Mock setup mirrors MagicItems.backNavFilter.test.jsx (store-backed
// localStorage + the same mock set); the MagicItemCard mock gains the
// expansion contract (MagicItems.test.jsx shape): .active toggles with the
// expand prop and the toggle carries aria-expanded, so the lane-level
// derivation is observable as DOM state.
const mockMagicItemsState = { data: [], loading: false, error: null, retry: vi.fn() };

vi.mock('../../data/dataServiceHooks', () => ({
    useMagicItems: vi.fn(() => mockMagicItemsState),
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
    default: vi.fn(({ magicItem, expand, onExpand }) => (
        // Expansion contract mirror: the card element carries id={index} and
        // toggles .active with the expand prop; the toggle div carries
        // aria-expanded and drives the lane's onExpand toggle (the real
        // MagicItemCard routes through cardToggleProps).
        <div id={magicItem?.index} className={expand ? 'card active' : 'card'} data-testid={`magic-item-card-${magicItem?.index}`}>
            <span>{magicItem?.name}</span>
            <div
                role="button"
                tabIndex={0}
                aria-expanded={expand}
                data-testid={`toggle-${magicItem?.index}`}
                onClick={() => onExpand(!expand)}
            >
                {expand ? 'Collapse' : 'Expand'}
            </div>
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
    default: vi.fn(({ filter, setFilter }) => (
        <div data-testid="filter-form-2024">
            <span data-testid="name-value">{filter.name}</span>
            {/* The real form's handleNameChange is setFilter({...filter, name})
                (the change-save effect persists); the input lets the
                no-fight-with-typing test drive that path. */}
            <input
                aria-label="Name"
                value={filter.name}
                onChange={(event) => setFilter({ ...filter, name: event.target.value })}
            />
        </div>
    )),
}));

const localStorageModule = await import('../../utils/localStorage');
const { scrollIntoView } = await import('../../data/utils');

import MagicItems from './MagicItems';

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

// BackProbe/ForwardProbe: navigate(±1) is exactly what the browser Back/
// Forward buttons drive through the router — the MemoryRouter vehicle for
// walking the history stack the expand/collapse writes created.
function BackProbe() {
    const navigate = useNavigate();
    return (
        <button data-testid="back" onClick={() => navigate(-1)}>Back</button>
    );
}

function ForwardProbe() {
    const navigate = useNavigate();
    return (
        <button data-testid="forward" onClick={() => navigate(1)}>Forward</button>
    );
}

// MemoryRouter starts at the LAST initialEntries entry (createMemoryHistory's
// index defaults to entries.length - 1), so [expandedEntry, collapsedEntry]
// opens expanded with Back/Forward targets behind/ahead of it.
const laneElement = (entries) => (
    <MemoryRouter initialEntries={entries}>
        <MagicItems />
        <UrlParamsProbe />
        <BackProbe />
        <ForwardProbe />
    </MemoryRouter>
);

const urlParams = () => new URLSearchParams(screen.getByTestId('url-params').textContent);
const activeCardIds = () => Array.from(document.querySelectorAll('.card.active')).map((el) => el.id);
const storageWriteCount = () => localStorageModule.setLocalStorageItem.mock.calls.length;

const mockMagicItems = [
    { index: 'sword', name: 'Sword of Sharpness', rarity: 'very rare', type: 'Weapon', requiresAttunement: true },
    { index: 'potion', name: 'Potion of Healing', rarity: 'common', type: 'Potion', requiresAttunement: false },
    { index: 'rope', name: 'Rope of Climbing', rarity: 'common', type: 'Wondrous Item', requiresAttunement: false },
];

describe('MagicItems — Back/Forward expansion sync (URL is the source of truth)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        mockMagicItemsState.data = mockMagicItems;
        mockMagicItemsState.loading = false;
        mockMagicItemsState.error = null;
    });

    // Acceptance criteria 1+3 verbatim: cold expanded → collapse → URL filter-
    // only → Back re-lands the ?index= entry AND the card re-expands; the
    // reverse leg (Back to the param-less entry) collapses it.
    it('Back collapses and Back again re-expands — the expansion follows ?index=, not a stale copy', () => {
        render(laneElement(['/magic-items?index=sword']));

        // Cold deep link: the card is expanded (aria-expanded truthful).
        expect(activeCardIds()).toEqual(['sword']);
        expect(screen.getByTestId('toggle-sword')).toHaveAttribute('aria-expanded', 'true');

        // Collapse: the URL strips ONLY ?index= and the card collapses.
        fireEvent.click(screen.getByTestId('toggle-sword'));
        expect(urlParams().toString()).toBe('');
        expect(activeCardIds()).toEqual([]);

        // Back: the ?index= entry returns ...
        fireEvent.click(screen.getByTestId('back'));
        expect(urlParams().toString()).toBe('index=sword');

        // ... and the card RE-EXPANDS (pre-fix: the useState copy stayed
        // collapsed-agnostic — the address bar and the visible expansion
        // silently diverged).
        expect(activeCardIds()).toEqual(['sword']);
        expect(screen.getByTestId('toggle-sword')).toHaveAttribute('aria-expanded', 'true');

        // Forward re-lands the collapse entry → the card collapses again
        // (the absence of ?index= IS the collapse signal, both directions).
        fireEvent.click(screen.getByTestId('forward'));
        expect(urlParams().toString()).toBe('');
        expect(activeCardIds()).toEqual([]);
    });

    // Acceptance criterion 2: Forward onto an ?index= entry expands the target.
    // The real vehicle: the merged expand entry BEHIND a collapse entry —
    // Back collapses, Forward re-lands the index entry and re-expands. The
    // index target PASSES the filter (a filter-hidden target is the
    // DeepLinkHiddenNotice scenario, locked elsewhere).
    it('Forward onto an ?index= entry expands the target card', () => {
        // History: [filter-only entry, merged entry] — MemoryRouter starts at
        // the LAST entry (the expanded one).
        render(laneElement(['/magic-items?name=rope', '/magic-items?name=rope&index=rope']));

        expect(activeCardIds()).toEqual(['rope']);

        // Back: the filter-only entry — the card collapses (no ?index=).
        fireEvent.click(screen.getByTestId('back'));
        expect(urlParams().toString()).toBe('name=rope');
        expect(activeCardIds()).toEqual([]);

        // Forward: the ?index= entry returns ...
        fireEvent.click(screen.getByTestId('forward'));
        expect(urlParams().toString()).toBe('name=rope&index=rope');

        // ... and the target card EXPANDS (pre-fix: the useState copy stayed
        // expanded-agnostic — Forward re-landing the merged entry left the
        // expansion to whatever stale state the card happened to hold).
        expect(activeCardIds()).toEqual(['rope']);
        expect(screen.getByTestId('toggle-rope')).toHaveAttribute('aria-expanded', 'true');
    });

    // A merged expand entry (filter params + index) survives the round trip:
    // Back to the filter-only entry collapses the card, filter params remain.
    it('Back to the filter-only entry collapses the card while the filter params remain', () => {
        // [filter-only entry, merged entry] — starts at the merged entry.
        render(laneElement(['/magic-items?name=sword', '/magic-items?name=sword&index=sword']));

        expect(activeCardIds()).toEqual(['sword']);

        fireEvent.click(screen.getByTestId('back'));
        expect(urlParams().toString()).toBe('name=sword');
        expect(activeCardIds()).toEqual([]);
    });

    // Acceptance criterion 4: idempotent bail — when the card already matches
    // the URL's ?index= target, a re-landing location change causes no churn:
    // no re-scroll, no extra storage writes, the expansion stays put.
    it('re-landing an entry whose ?index= already matches the shown card causes no churn', async () => {
        // Two entries carrying the SAME ?index= — the Back target's card
        // already matches the URL target.
        render(laneElement(['/magic-items?index=sword', '/magic-items?index=sword']));

        // Let the mount deep-link scroll land, then capture the baselines.
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('sword'));
        const writesAfterMount = storageWriteCount();
        const scrollsAfterMount = scrollIntoView.mock.calls.length;

        fireEvent.click(screen.getByTestId('back'));

        // The expansion is unchanged (already matching)...
        expect(activeCardIds()).toEqual(['sword']);
        // ...no re-scroll (the scroll effect is keyed on the index value,
        // which did not change), ...
        expect(scrollIntoView.mock.calls.length).toBe(scrollsAfterMount);
        // ...and no new storage writes.
        expect(storageWriteCount()).toBe(writesAfterMount);
    });

    // Acceptance criterion 5: typing in a filter input never carries URL
    // params, so the derivation never moves — the card neither collapses nor
    // re-expands under the typing.
    it('typing a filter on a ?index= URL neither collapses nor re-expands the card', () => {
        render(laneElement(['/magic-items?index=sword']));
        expect(activeCardIds()).toEqual(['sword']);

        // 'o' matches every item's name — the expanded card stays rendered.
        fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'o' } });

        expect(activeCardIds()).toEqual(['sword']);
        expect(screen.getByTestId('toggle-sword')).toHaveAttribute('aria-expanded', 'true');
        // The typed path never rewrites the URL.
        expect(urlParams().toString()).toBe('index=sword');
    });
});