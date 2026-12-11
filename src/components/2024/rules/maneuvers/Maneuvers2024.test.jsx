import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useEffect } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import Maneuvers2024 from './Maneuvers2024';
import { use2024Maneuvers } from '../../../../data/dataService';
import { scrollIntoView } from '../../../../data/utils';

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

    it('shows an empty message when there is no data', () => {
        use2024Maneuvers.mockReturnValue({ data: [], loading: false });
        renderWithRouter(<Maneuvers2024 />);
        expect(screen.getByText(/No maneuvers found/)).toBeInTheDocument();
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

    it('shows a no-match message', () => {
        renderWithRouter(<Maneuvers2024 />);
        fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'zzz' } });
        expect(screen.getByText(/No maneuvers match/)).toBeInTheDocument();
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

        it('reads the persisted filter from the maneuversFilter key and seeds storage on mount', () => {
            renderWithRouter(<Maneuvers2024 />);
            expect(mockGetLocalStorageItem).toHaveBeenCalledWith('maneuversFilter');
            // Unconditional mount write (effect-persist pattern) — also the
            // corrupted-key convergence path below.
            expect(mockSetLocalStorageItem).toHaveBeenCalledWith('maneuversFilter', DEFAULT_FILTER);
        });

        it('loads a saved filter through sanitizeFilter into the controls and the predicate', () => {
            mockSavedFilter({ name: 'parry', actionType: 'reaction' });
            renderWithRouter(<Maneuvers2024 />);
            expect(screen.getByLabelText('Search')).toHaveValue('parry');
            expect(screen.getByLabelText('Action')).toHaveValue('reaction');
            expect(screen.getByText('Parry')).toBeInTheDocument();
            expect(screen.queryByText('Ambush')).toBeNull();
        });

        it('writes a name-filter change through to localStorage without an explicit save', () => {
            renderWithRouter(<Maneuvers2024 />);
            fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'parry' } });
            expect(mockSetLocalStorageItem).toHaveBeenCalledWith('maneuversFilter', { name: 'parry', actionType: 'All' });
        });

        it('writes an actionType change through to localStorage', () => {
            renderWithRouter(<Maneuvers2024 />);
            fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'reaction' } });
            expect(mockSetLocalStorageItem).toHaveBeenCalledWith('maneuversFilter', { name: '', actionType: 'reaction' });
        });

        it('never writes an undefined key — the real LOCAL_STORAGE_KEYS flows through importOriginal', () => {
            renderWithRouter(<Maneuvers2024 />);
            fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'parry' } });
            expect(mockSetLocalStorageItem.mock.calls.length).toBeGreaterThan(0);
            for (const [key] of mockSetLocalStorageItem.mock.calls) {
                expect(key).not.toBe('undefined');
            }
        });

        it('repairs a wrong-typed saved filter and rewrites the key to defaults on mount', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            mockSavedFilter({ name: ['parry'], actionType: 42 });
            renderWithRouter(<Maneuvers2024 />);
            // In-memory repair: defaults win and the lane renders every card
            expect(screen.getByLabelText('Search')).toHaveValue('');
            expect(screen.getByLabelText('Action')).toHaveValue('All');
            expect(screen.getByText('Ambush')).toBeInTheDocument();
            // sanitizeFilter flagged the repaired keys
            expect(warn).toHaveBeenCalledWith(expect.stringContaining('sanitizeFilter'));
            // The mount write converged storage back to the clean defaults
            expect(mockSetLocalStorageItem).toHaveBeenCalledWith('maneuversFilter', DEFAULT_FILTER);
            warn.mockRestore();
        });

        it('does not warn when the saved filter is clean (second-reload contract)', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            mockSavedFilter({ name: 'parry', actionType: 'All' });
            renderWithRouter(<Maneuvers2024 />);
            expect(warn).not.toHaveBeenCalled();
            warn.mockRestore();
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

    it('expands a card on click and collapses it on a second click', () => {
        renderWithRouter(<Maneuvers2024 />);
        const header = screen.getByText('Ambush').closest('.card-header');

        fireEvent.click(header);
        expect(screen.getByText(/Stealth or Initiative\./)).toBeInTheDocument();

        fireEvent.click(header);
        expect(screen.queryByText(/Stealth or Initiative\./)).toBeNull();
    });

    it('renders one card per maneuver with a unique id', () => {
        const { container } = renderWithRouter(<Maneuvers2024 />);
        const ids = [...container.querySelectorAll('.card')].map((card) => card.id);
        expect(ids).toHaveLength(MANEUVERS.length);
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids).toContain('ambush');
    });

    // --- Deep-link parity (?index= read + expand→URL write), mirroring Races.deepLink.test.jsx ---

    it('expands and scrolls to the card for a ?index= deep link on cold load', () => {
        renderWithRouter(<Maneuvers2024 />, '/2024/rules/maneuvers?index=ambush');

        const activeCard = document.querySelector('.card.active');
        expect(activeCard).not.toBeNull();
        expect(activeCard.id).toBe('ambush');
        expect(scrollIntoView).toHaveBeenCalledWith('ambush');
    });

    it('resolves a multi-word maneuver slug (?index=trip-attack) to the right card', () => {
        renderWithRouter(<Maneuvers2024 />, '/2024/rules/maneuvers?index=trip-attack');

        const activeCard = document.querySelector('.card.active');
        expect(activeCard).not.toBeNull();
        expect(activeCard.id).toBe('trip-attack');
        expect(scrollIntoView).toHaveBeenCalledWith('trip-attack');
    });

    it('writes the slug — not the raw display name — to ?index= when a card is expanded', () => {
        renderWithRouter(<Maneuvers2024 />, '/2024/rules/maneuvers');
        const cardHeader = screen.getByText('Trip Attack').closest('.card-header');
        fireEvent.click(cardHeader);
        expect(recordedSearches[recordedSearches.length - 1]).toBe('?index=trip-attack');
        expect(scrollIntoView).toHaveBeenCalledWith('trip-attack');
    });

    it('clears ?index= when the expanded card is collapsed', () => {
        renderWithRouter(<Maneuvers2024 />, '/2024/rules/maneuvers?index=trip-attack');
        expect(document.querySelector('.card.active').id).toBe('trip-attack');
        const cardHeader = screen.getByText('Trip Attack').closest('.card-header');
        fireEvent.click(cardHeader);
        expect(recordedSearches[recordedSearches.length - 1]).toBe('');
        expect(document.querySelector('.card.active')).toBeNull();
    });

    it('does not expand or scroll for a ?index= that matches no maneuver', () => {
        renderWithRouter(<Maneuvers2024 />, '/2024/rules/maneuvers?index=nonexistent');
        expect(document.querySelector('.card.active')).toBeNull();
        expect(scrollIntoView).not.toHaveBeenCalled();
    });
});