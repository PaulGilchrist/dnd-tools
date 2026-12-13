// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, useSearchParams, useNavigate } from 'react-router-dom';
import { RuleVersionProvider } from '../../context/RuleVersionContext';
import EquipmentItems from './EquipmentItems';

// Back/Forward card-expansion sync (2026-12-12 run-61 backlog): the URL IS
// the source of truth for expansion — the lane DERIVES shownCard from ?index=
// (shared cardIndexFromParams) instead of copying it into useState, so Back
// onto a param-less entry COLLAPSES the expanded card and Back/Forward onto
// an ?index= entry EXPANDS the target (parity with the spells/monsters lanes).
// Pre-fix the useState copy diverged from the address bar: Back left the card
// expanded with no ?index= in the URL. Mock setup mirrors
// EquipmentItems.backNavFilter.test.jsx (store-backed storage + the
// write-through lane's convergence seeding); the EquipmentItemList mock gains
// the expansion contract: .active toggles with the shownCard match and the
// toggle carries aria-expanded, so the lane-level derivation is observable
// as DOM state (EquipmentItem itself is prop-driven — locked by
// EquipmentItemList.test.jsx / EquipmentItem.test.jsx).
vi.mock('../../data/dataService', () => ({
    useEquipment: vi.fn(),
    useWeaponProperties: vi.fn(),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// In-memory localStorage stand-in — importOriginal + selective overrides: the
// REAL sanitizeFilter/keys flow through (RuleVersionProvider reads/writes
// ruleVersion through the mocked string helpers below); only the storage
// functions are replaced, routing to the mock store (playbook recipe).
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
        removeLocalStorageItem: vi.fn((key) => { delete store[key]; }),
        getLocalStorageString: vi.fn((key) => store[key]?.toString() ?? null),
        setLocalStorageString: vi.fn((key, value) => { store[key] = value; }),
        __resetStore: resetStore,
        __getMockStore: () => store,
    };
});

vi.mock('./EquipmentFilterForm', () => ({
    default: vi.fn(({ filter, setFilter, onFilterChange }) => (
        <div data-testid="equipment-filter-form">
            <span data-testid="name-value">{filter.name}</span>
            {/* The real form's handleNameChange is setFilter({...filter, name})
                + onFilterChange(newFilter) (the write-through lane persists
                through BOTH); the input lets the no-fight-with-typing test
                drive that path. */}
            <input
                aria-label="Name"
                value={filter.name}
                onChange={(event) => {
                    const nextFilter = { ...filter, name: event.target.value };
                    setFilter(nextFilter);
                    onFilterChange(nextFilter);
                }}
            />
        </div>
    )),
}));

vi.mock('./WeaponPropertyDescription', () => ({
    default: vi.fn(() => <div data-testid="weapon-property-description" />),
}));

vi.mock('./EquipmentItemList', () => ({
    default: vi.fn(({ filteredItems, shownCard, expandCard }) => (
        <div data-testid="equipment-item-list">
            {filteredItems.map((item) => (
                <div
                    key={item.index}
                    id={item.index}
                    className={shownCard === item.index ? 'card active' : 'card'}
                    data-testid={`item-${item.index}`}
                >
                    <span>{item.name}</span>
                    <div
                        role="button"
                        tabIndex={0}
                        aria-expanded={shownCard === item.index}
                        data-testid={`toggle-${item.index}`}
                        onClick={() => expandCard(item.index, shownCard !== item.index)}
                    >
                        {shownCard === item.index ? 'Collapse' : 'Expand'}
                    </div>
                </div>
            ))}
        </div>
    )),
}));

const { useEquipment, useWeaponProperties } = vi.mocked(await import('../../data/dataService'));
const localStorageModule = await import('../../utils/localStorage');
const { LOCAL_STORAGE_KEYS } = localStorageModule;
const { scrollIntoView } = vi.mocked(await import('../../data/utils'));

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

const wrap = (entries) => (
    <RuleVersionProvider>
        <MemoryRouter initialEntries={entries}>
            <EquipmentItems />
            <UrlParamsProbe />
            <BackProbe />
            <ForwardProbe />
        </MemoryRouter>
    </RuleVersionProvider>
);

const urlParams = () => new URLSearchParams(screen.getByTestId('url-params').textContent);
const activeCardIds = () => Array.from(document.querySelectorAll('.card.active')).map((el) => el.id);
const storageWriteCount = () => localStorageModule.setLocalStorageItem.mock.calls.length;

const mockEquipment = [
    { index: 'backpack', name: 'Backpack', equipment_category: 'Adventuring Gear', cost: { quantity: 2, unit: 'gp' } },
    { index: 'longsword', name: 'Longsword', equipment_category: 'Weapon', weapon_range: 'Melee', cost: { quantity: 15, unit: 'gp' } },
    { index: 'rope', name: 'Rope of Climbing', equipment_category: 'Adventuring Gear', cost: { quantity: 1, unit: 'gp' } },
];

describe('EquipmentItems — Back/Forward expansion sync (URL is the source of truth)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorageModule.__resetStore();
        useEquipment.mockReturnValue({ data: mockEquipment, loading: false, error: null, retry: vi.fn() });
        useWeaponProperties.mockReturnValue({ data: [], loading: false });
    });

    // Acceptance criteria 1-3 in ONE history walk: the expansion always
    // follows ?index= (the lane DERIVES shownCard from the URL via the shared
    // cardIndexFromParams — no useState copy to diverge). Pre-fix the copy
    // stayed expanded after Back onto a param-less entry with no ?index= in
    // the address bar. The user-toggle collapse leg closes the loop (click →
    // URL strip → derive → collapse); the URL-side merge/strip semantics are
    // locked in EquipmentItems.shareUrl.test.jsx.
    it('expansion follows ?index= across Back/Forward and a user collapse — the URL is the source of truth', () => {
        // History: [?index=longsword, param-less, ?index=rope] — MemoryRouter
        // starts at the LAST entry (the expanded one).
        render(wrap([
            '/equipment-items?index=longsword',
            '/equipment-items',
            '/equipment-items?index=rope',
        ]));

        // Cold deep link: the target card is expanded (aria-expanded truthful).
        expect(activeCardIds()).toEqual(['rope']);
        expect(screen.getByTestId('toggle-rope')).toHaveAttribute('aria-expanded', 'true');

        // Back onto the param-less entry: the card COLLAPSES (no ?index=).
        fireEvent.click(screen.getByTestId('back'));
        expect(urlParams().toString()).toBe('');
        expect(activeCardIds()).toEqual([]);

        // Back again: the ?index=longsword entry re-lands ...
        fireEvent.click(screen.getByTestId('back'));
        expect(urlParams().toString()).toBe('index=longsword');
        // ... and the OTHER card expands from the URL alone.
        expect(activeCardIds()).toEqual(['longsword']);

        // Forward onto the param-less entry collapses it again ...
        fireEvent.click(screen.getByTestId('forward'));
        expect(activeCardIds()).toEqual([]);
        // ... and Forward onto an ?index= entry EXPANDS the target (criterion 2).
        fireEvent.click(screen.getByTestId('forward'));
        expect(urlParams().toString()).toBe('index=rope');
        expect(activeCardIds()).toEqual(['rope']);

        // User-initiated collapse: the toggle strips ?index= and the card
        // collapses (URL side locked in shareUrl.test.jsx).
        fireEvent.click(screen.getByTestId('toggle-rope'));
        expect(urlParams().toString()).toBe('');
        expect(activeCardIds()).toEqual([]);

        // Back re-lands the ?index=rope entry the toggle pushed off ...
        fireEvent.click(screen.getByTestId('back'));
        expect(urlParams().toString()).toBe('index=rope');
        // ... and the card RE-EXPANDS (pre-fix: the useState copy kept its
        // own state — the address bar and the visible expansion diverged).
        expect(activeCardIds()).toEqual(['rope']);
        expect(screen.getByTestId('toggle-rope')).toHaveAttribute('aria-expanded', 'true');
    });

    // Acceptance criterion 4: idempotent bail — when the card already matches
    // the URL's ?index= target, a re-landing location change causes no churn:
    // no re-scroll, no extra storage writes, the expansion stays put.
    it('re-landing an entry whose ?index= already matches the shown card causes no churn', async () => {
        // Two entries carrying the SAME ?index= — the Back target's card
        // already matches the URL target.
        render(wrap(['/equipment-items?index=longsword', '/equipment-items?index=longsword']));

        // Let the mount deep-link scroll land, then capture the baselines.
        await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('longsword'));
        const writesAfterMount = storageWriteCount();
        const scrollsAfterMount = scrollIntoView.mock.calls.length;

        fireEvent.click(screen.getByTestId('back'));

        // The expansion is unchanged (already matching)...
        expect(activeCardIds()).toEqual(['longsword']);
        // Give any re-scheduled scroll a chance to fire (jsdom rAF is
        // timer-driven, ~16ms) before asserting the negative — a synchronous
        // check would pass even if the effect re-ran and scheduled a re-scroll.
        await new Promise((resolve) => setTimeout(resolve, 50));
        // ... no re-scroll (the scroll effect is keyed on the index value,
        // which did not change), ...
        expect(scrollIntoView.mock.calls.length).toBe(scrollsAfterMount);
        // ...and no new storage writes (the convergence effect is compare-
        // before-write; the re-applied filter path is untouched — no filter
        // params on these entries).
        expect(storageWriteCount()).toBe(writesAfterMount);
    });

    // Acceptance criterion 5: typing in a filter input never carries URL
    // params, so the derivation never moves — the card neither collapses nor
    // re-expands under the typing.
    it('typing a filter on a ?index= URL neither collapses nor re-expands the card', () => {
        render(wrap(['/equipment-items?index=longsword']));
        expect(activeCardIds()).toEqual(['longsword']);

        // 'o' matches Longsword + Rope (Backpack is filtered out — the
        // expanded card stays rendered).
        fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'o' } });

        expect(activeCardIds()).toEqual(['longsword']);
        expect(screen.getByTestId('toggle-longsword')).toHaveAttribute('aria-expanded', 'true');
        // The typed path never rewrites the URL (the write-through persists
        // the filter to storage — the convergence effect's job, not the
        // expansion path's).
        expect(urlParams().toString()).toBe('index=longsword');
    });
});