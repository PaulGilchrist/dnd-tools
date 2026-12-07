import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import Names from './Names';

vi.mock('../../data/dataService', () => ({
    useNames: vi.fn(),
    useBuildingNames: vi.fn(),
}));

vi.mock('../../hooks/useBookmarks', () => ({
    useBookmarks: () => ({ isBookmarked: () => false, toggle: vi.fn() }),
}));

vi.mock('../../utils/localStorage', async () => {
    const actual = await vi.importActual('../../utils/localStorage');
    return { ...actual, getLocalStorageItem: vi.fn(() => null) };
});

import { useNames, useBuildingNames } from '../../data/dataService';
import { getLocalStorageItem, LOCAL_STORAGE_KEYS } from '../../utils/localStorage';

// npc-names.json is an object keyed by race name; the six races that carry surnames also have
// `family` + `familyType`. building-names.json holds the non-race banks as { first, second }.
const NAMES = {
    Elf: { male: ['Aelar'], female: ['Bree'], family: ['Holimion'], familyType: 'Family' },
    Goblin: { male: ['Blik'], female: ['Azha'] },
    'Human-Celtic': { male: ['Brian'], female: ['Bran'] },
};
const BUILDINGS = { tavern: { first: ['The Silver'], second: ['Eel'] } };

const mockData = ({ names = NAMES, buildings = BUILDINGS } = {}) => {
    useNames.mockReturnValue({ data: names, loading: false });
    useBuildingNames.mockReturnValue({ data: buildings, loading: false });
};

// The component defers getNames behind setTimeout(0), so every interaction needs a macrotask flush.
const flush = async () => {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
};

// Render AND let the mount-time deferred getNames fire before interacting. Without that flush the
// deferred call lands afterwards and wipes the table: getNames clears shownNames *before* its
// early return for an empty index, so a late no-arg call blanks whatever the interaction produced.
const renderNames = async () => {
    render(<Names />);
    await flush();
};

const selects = () => screen.getAllByRole('combobox');

const choose = async (type, index, sex) => {
    fireEvent.change(selects()[0], { target: { value: type } });
    fireEvent.change(selects()[1], { target: { value: index } });
    if (sex) fireEvent.change(selects()[2], { target: { value: sex } });
    await flush();
};

const raceOptions = () => [...document.querySelector('select[name="index"]').options]
    .filter((option) => !option.disabled)
    .map((option) => option.value);

describe('Names', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        getLocalStorageItem.mockReturnValue(null);
    });

    it('shows loading state while either bank loads', () => {
        useNames.mockReturnValue({ data: null, loading: true });
        useBuildingNames.mockReturnValue({ data: null, loading: true });

        render(<Names />);
        expect(screen.getByText('Loading names...')).toBeInTheDocument();
    });

    it('reads the male pool off the race object by default', async () => {
        mockData();
        await renderNames();

        await choose('race', 'Elf');
        expect(screen.getByText('Aelar')).toBeInTheDocument();
        expect(screen.queryByText('Bree')).not.toBeInTheDocument();
    });

    it('reads the female pool when sex is female', async () => {
        mockData();
        await renderNames();

        await choose('race', 'Elf', 'female');
        expect(screen.getByText('Bree')).toBeInTheDocument();
    });

    it('renders the family column headed by familyType', async () => {
        mockData();
        await renderNames();

        await choose('race', 'Elf');
        expect(screen.getByText('Family Names')).toBeInTheDocument();
        expect(screen.getByText('Holimion')).toBeInTheDocument();
    });

    it('renders no family column for a race without familyType', async () => {
        mockData();
        await renderNames();

        await choose('race', 'Goblin');
        expect(screen.getByText('Blik')).toBeInTheDocument();
        expect(screen.queryByText('Family Names')).not.toBeInTheDocument();
    });

    it('offers Human-Celtic, the race merged in from names.json', async () => {
        mockData();
        await renderNames();

        fireEvent.change(selects()[0], { target: { value: 'race' } });
        expect(raceOptions()).toContain('Human-Celtic');
    });

    it('renders a building as two columns rather than male/female', async () => {
        mockData();
        await renderNames();

        await choose('building', 'tavern');
        expect(screen.getByText('First Part')).toBeInTheDocument();
        expect(screen.getByText('Last Part')).toBeInTheDocument();
        expect(screen.getByText('The Silver')).toBeInTheDocument();
        expect(screen.getByText('Eel')).toBeInTheDocument();
    });

    it('resolves a slug saved while the data was still an array of entries', async () => {
        getLocalStorageItem.mockImplementation((key) => (
            key === LOCAL_STORAGE_KEYS.NAMES_FILTER
                ? { index: 'human-celtic', type: 'race', sex: 'male', used: 'All' }
                : null
        ));
        mockData();

        await renderNames();

        expect(document.querySelector('select[name="index"]').value).toBe('Human-Celtic');
        expect(screen.getByText('Brian')).toBeInTheDocument();
    });

    it('renders no names for a saved index that matches no race', async () => {
        getLocalStorageItem.mockImplementation((key) => (
            key === LOCAL_STORAGE_KEYS.NAMES_FILTER
                ? { index: 'not-a-race', type: 'race', sex: 'male', used: 'All' }
                : null
        ));
        mockData();

        await renderNames();

        // getNames early-returns on an unresolvable index, so no table is rendered. The <select>
        // itself falls back to displaying its first option — assert on the table, not the select.
        expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('renders no table when both banks are empty', async () => {
        mockData({ names: {}, buildings: {} });
        await renderNames();

        expect(screen.queryByText('Loading names...')).not.toBeInTheDocument();
        expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });
});
