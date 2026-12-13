// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useEffect } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import Maneuvers2024 from './Maneuvers2024';
import { use2024Maneuvers } from '../../../../data/dataService';
import { scrollIntoView } from '../../../../data/utils';

// Lane-level coverage for the maneuvers page. Adjacent contracts live in sibling files:
// card rendering + slug keying (Maneuver2024.test.jsx), the fetch-failure error state
// AND the genuinely-empty-data message (Maneuvers2024.dataError.test.jsx), and the
// deep-link hidden-by-filters notice (Maneuvers2024.hiddenDeepLink.test.jsx).

vi.mock('../../../../data/dataService', () => ({
    use2024Maneuvers: vi.fn(),
}));

vi.mock('../../../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

// Persistence mocks (MagicItems.test.jsx recipe): importOriginal + selective
// overrides — the REAL sanitizeFilter/LOCAL_STORAGE_KEYS flow through so
// hand-mirrored copies can't go stale; only the storage functions are replaced
// with the module-scope vi.fn instances the tests drive.
const mockGetLocalStorageItem = vi.fn();
const mockSetLocalStorageItem = vi.fn();

vi.mock('../../../../utils/localStorage', async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        getLocalStorageItem: (...args) => mockGetLocalStorageItem(...args),
        setLocalStorageItem: (...args) => mockSetLocalStorageItem(...args),
    };
});

// The page renders Only2024ContentNotice, which reads the rule version from context.
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

vi.mock('../../../../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

// Records every location.search the router lands on so URL round-trip assertions read the actual
// param the page wrote (Races.deepLink.test.jsx pattern).
const recordedSearches = [];
function SearchProbe() {
    const { search } = useLocation();
    useEffect(() => { recordedSearches.push(search); }, [search]);
    return null;
}

const MANEUVERS = [
    { name: 'Ambush', description: 'Stealth or Initiative.', actionType: 'skill_check' },
    { name: 'Parry', description: 'Reduce damage.', actionType: 'reaction' },
    { name: 'Trip Attack', description: 'KnProne.', actionType: 'attack_rider' },
    { name: 'Rally', description: 'Temp HP.', actionType: 'bonus_action' },
];

describe('Maneuvers2024', () => {
    beforeEach(() => {
        recordedSearches.length = 0;
        use2024Maneuvers.mockReturnValue({ data: MANEUVERS, loading: false });
        mockGetLocalStorageItem.mockReturnValue(null);
    });

    const renderWithRouter = (component, path = '/') =>
        render(<MemoryRouter initialEntries={[path]}>{component}<SearchProbe /></MemoryRouter>);

    it('shows a loading state', () => {
        use2024Maneuvers.mockReturnValue({ data: null, loading: true });
        renderWithRouter(<Maneuvers2024 />);
        expect(screen.getByText(/Loading maneuvers/)).toBeInTheDocument();
    });

    it('renders every maneuver', () => {
        renderWithRouter(<Maneuvers2024 />);
        MANEUVERS.forEach((maneuver) => {
            expect(screen.getByText(maneuver.name)).toBeInTheDocument();
        });
    });

    it('filters by name', () => {
        renderWithRouter(<Maneuvers2024 />);
        fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'parry' } });
        expect(screen.getByText('Parry')).toBeInTheDocument();
        expect(screen.queryByText('Ambush')).toBeNull();
    });

    it('filters by action type', () => {
        renderWithRouter(<Maneuvers2024 />);
        fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'reaction' } });
        expect(screen.getByText('Parry')).toBeInTheDocument();
        expect(screen.queryByText('Ambush')).toBeNull();
    });

    // --- Filter persistence (maneuversFilter — the UNSUFFIXED shared-dataset key;
    // MagicItems.test.jsx "localStorage persistence" recipe) ---

    describe('filter persistence', () => {
        const DEFAULT_FILTER = { name: '', actionType: 'All' };

        const mockSavedFilter = (saved) => {
            mockGetLocalStorageItem.mockImplementation((key) => {
                if (key === 'maneuversFilter') return saved;
                return null;
            });
        };

        it('loads a saved filter into the controls and the predicate', () => {
            mockSavedFilter({ name: 'parry', actionType: 'reaction' });
            renderWithRouter(<Maneuvers2024 />);
            expect(screen.getByLabelText('Search')).toHaveValue('parry');
            expect(screen.getByLabelText('Action')).toHaveValue('reaction');
            expect(screen.getByText('Parry')).toBeInTheDocument();
            expect(screen.queryByText('Ambush')).toBeNull();
        });

        it('seeds defaults on mount and writes every change through to the maneuversFilter key', () => {
            renderWithRouter(<Maneuvers2024 />);
            // Unconditional mount write (effect-persist pattern) seeds the key with the defaults.
            expect(mockSetLocalStorageItem).toHaveBeenCalledWith('maneuversFilter', DEFAULT_FILTER);

            fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'parry' } });
            expect(mockSetLocalStorageItem).toHaveBeenCalledWith('maneuversFilter', { name: 'parry', actionType: 'All' });

            fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'reaction' } });
            expect(mockSetLocalStorageItem).toHaveBeenCalledWith('maneuversFilter', { name: 'parry', actionType: 'reaction' });
        });

        it('repairs a wrong-typed saved filter and converges storage to defaults on mount', () => {
            mockSavedFilter({ name: ['parry'], actionType: 42 });
            renderWithRouter(<Maneuvers2024 />);
            // In-memory repair: sanitizeFilter's defaults win and the lane renders every card
            expect(screen.getByLabelText('Search')).toHaveValue('');
            expect(screen.getByLabelText('Action')).toHaveValue('All');
            expect(screen.getByText('Ambush')).toBeInTheDocument();
            // The mount write converged storage back to the clean defaults — ONE load to
            // converge (the warn/silence contract itself is owned by utils/localStorage.test.js)
            expect(mockSetLocalStorageItem).toHaveBeenCalledWith('maneuversFilter', DEFAULT_FILTER);
        });

        it('Reset restores defaults in state AND the persisted key (effect-persist: setFilter alone)', () => {
            renderWithRouter(<Maneuvers2024 />);
            fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'zzz' } });
            expect(screen.getByText('No maneuvers match your filters')).toBeInTheDocument();
            mockSetLocalStorageItem.mockClear(); // drop the zero-match write
            fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
            expect(screen.getByLabelText('Search')).toHaveValue('');
            expect(screen.getByText('Ambush')).toBeInTheDocument();
            expect(screen.queryByText('No maneuvers match your filters')).toBeNull();
            expect(mockSetLocalStorageItem).toHaveBeenCalledWith('maneuversFilter', DEFAULT_FILTER);
        });
    });

    // --- Deep-link parity (?index= read + expand→URL write), mirroring Races.deepLink.test.jsx ---

    // The multi-word slug is the keying bug class: card ids and ?index= values are
    // slugify(name), so a raw-name comparison would silently fail to resolve it.
    it.each(['ambush', 'trip-attack'])('expands and scrolls to the ?index=%s deep-link target on cold load', (slug) => {
        renderWithRouter(<Maneuvers2024 />, `/2024/rules/maneuvers?index=${slug}`);

        const activeCard = document.querySelector('.card.active');
        expect(activeCard).not.toBeNull();
        expect(activeCard.id).toBe(slug);
        expect(scrollIntoView).toHaveBeenCalledWith(slug);
    });

    it('expands a card on click — reveals the description, writes the slug (not the display name) to ?index= and scrolls', () => {
        renderWithRouter(<Maneuvers2024 />, '/2024/rules/maneuvers');
        fireEvent.click(screen.getByText('Trip Attack').closest('.card-header'));

        expect(screen.getByText(/KnProne\./)).toBeInTheDocument();
        expect(recordedSearches[recordedSearches.length - 1]).toBe('?index=trip-attack');
        expect(scrollIntoView).toHaveBeenCalledWith('trip-attack');
    });

    it('collapses the expanded card and clears ?index= when it is clicked again', () => {
        renderWithRouter(<Maneuvers2024 />, '/2024/rules/maneuvers?index=trip-attack');
        expect(screen.getByText(/KnProne\./)).toBeInTheDocument();

        fireEvent.click(screen.getByText('Trip Attack').closest('.card-header'));

        expect(screen.queryByText(/KnProne\./)).toBeNull();
        expect(recordedSearches[recordedSearches.length - 1]).toBe('');
        expect(document.querySelector('.card.active')).toBeNull();
    });

    it('does not expand or scroll for a ?index= that matches no maneuver', () => {
        renderWithRouter(<Maneuvers2024 />, '/2024/rules/maneuvers?index=nonexistent');
        expect(document.querySelector('.card.active')).toBeNull();
        expect(scrollIntoView).not.toHaveBeenCalled();
    });
});