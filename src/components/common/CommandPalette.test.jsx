import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => ({
    ...(await importOriginal()),
    useNavigate: () => mockNavigate,
}));

// Mutable fixture the mocked hook filters/slices per call, mirroring the real
// hook's contract: { results (capped display slice), totalMatches (true count) }.
const mockIndexState = { entries: [] };
vi.mock('../../hooks/useSearchIndex', () => ({
    useSearchIndex: vi.fn((query = '', maxResults = 50) => {
        const q = query.trim().toLowerCase();
        const matched = q
            ? mockIndexState.entries.filter((entry) => entry.name.toLowerCase().includes(q))
            : mockIndexState.entries;
        return { results: matched.slice(0, maxResults), totalMatches: matched.length };
    }),
}));

import CommandPalette from './CommandPalette';

const makeEntries = (count, prefix) =>
    Array.from({ length: count }, (_, i) => ({
        type: 'Spell',
        name: `${prefix} ${i}`,
        path: `/spells?index=${prefix.toLowerCase()}-${i}`,
    }));

const renderPalette = (onClose = vi.fn()) => {
    render(<CommandPalette onClose={onClose} />);
    return { input: document.querySelector('.command-palette-input') };
};

const hint = () => document.querySelector('.command-palette-result-count');
const shownItems = () => document.querySelectorAll('.command-palette-item');
const typeQuery = (input, value) => fireEvent.change(input, { target: { value } });

describe('CommandPalette overflow hint', () => {
    beforeEach(() => {
        mockNavigate.mockClear();
        mockIndexState.entries = [];
    });

    it('shows both the shown count and the true total when results are truncated', () => {
        mockIndexState.entries = [...makeEntries(55, 'Dragon'), ...makeEntries(5, 'Fire')];
        const { input } = renderPalette();

        typeQuery(input, 'dragon');

        expect(shownItems()).toHaveLength(50);
        expect(hint()).toBeInTheDocument();
        expect(hint()).toHaveTextContent('Showing 50 of 55 matches');
    });

    it('renders no hint when every match fits within the cap', () => {
        mockIndexState.entries = makeEntries(10, 'Dragon');
        const { input } = renderPalette();

        typeQuery(input, 'dragon');

        expect(shownItems()).toHaveLength(10);
        expect(hint()).toBeNull();
    });

    it('renders no hint on the empty-query view when the index fits the cap', () => {
        mockIndexState.entries = makeEntries(10, 'Fire');

        renderPalette();

        expect(hint()).toBeNull();
    });

    it('flags truncation on the initial empty-query first-50 slice', () => {
        mockIndexState.entries = makeEntries(60, 'Fire');

        renderPalette();

        expect(shownItems()).toHaveLength(50);
        expect(hint()).toHaveTextContent('Showing 50 of 60 matches');
    });

    it('updates live: refining the query removes the hint, clearing restores it', () => {
        mockIndexState.entries = [...makeEntries(55, 'Dragon'), ...makeEntries(5, 'Fire')];
        const { input } = renderPalette();

        typeQuery(input, 'dragon');
        expect(hint()).toHaveTextContent('Showing 50 of 55 matches');

        typeQuery(input, 'Dragon 1');
        expect(hint()).toBeNull();

        typeQuery(input, '');
        expect(hint()).toHaveTextContent('Showing 50 of 60 matches');
    });

    it('shows No matches and no hint for a query with zero matches', () => {
        mockIndexState.entries = makeEntries(5, 'Dragon');
        const { input } = renderPalette();

        typeQuery(input, 'zzzz');

        expect(document.querySelector('.command-palette-empty')).toBeInTheDocument();
        expect(hint()).toBeNull();
    });
});

describe('CommandPalette existing behavior', () => {
    beforeEach(() => {
        mockNavigate.mockClear();
        mockIndexState.entries = [];
    });

    it('arrow-key selection cycles within the shown results only, never past the cap', () => {
        mockIndexState.entries = makeEntries(60, 'Dragon');
        const { input } = renderPalette();

        for (let i = 0; i < 60; i += 1) {
            fireEvent.keyDown(input, { key: 'ArrowDown' });
        }

        const items = shownItems();
        expect(items).toHaveLength(50);
        expect(document.querySelector('.command-palette-item.active')).toBe(items[49]);
    });

    it('Enter on the keyboard-selected result closes the palette and navigates to its path', () => {
        mockIndexState.entries = makeEntries(5, 'Dragon');
        const onClose = vi.fn();
        const { input } = renderPalette(onClose);

        // An untouched palette has NO selection (Enter is inert) — establish
        // the keyboard selection by typing a real query first.
        typeQuery(input, 'dragon');

        fireEvent.keyDown(input, { key: 'Enter' });

        expect(onClose).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith('/spells?index=dragon-0');
    });

    it('keyboard-selects the top-ranked result as soon as the query changes', () => {
        // The hook ranks results (exact first); the component must put
        // keyboard selection on the FIRST result so Enter picks it.
        mockIndexState.entries = makeEntries(5, 'Dragon');
        const { input } = renderPalette();

        typeQuery(input, 'dragon');

        const items = shownItems();
        expect(items).toHaveLength(5);
        expect(document.querySelector('.command-palette-item.active')).toBe(items[0]);
    });

    it('Escape closes the palette without navigating', () => {
        mockIndexState.entries = makeEntries(5, 'Dragon');
        const onClose = vi.fn();
        const { input } = renderPalette(onClose);

        fireEvent.keyDown(input, { key: 'Escape' });

        expect(onClose).toHaveBeenCalledTimes(1);
        expect(mockNavigate).not.toHaveBeenCalled();
    });
});

describe('CommandPalette untouched-selection contract', () => {
    // Invariant: a highlighted (.active) item means Enter will navigate to it.
    // An untouched palette highlights NOTHING, so Enter is inert — no
    // accidental navigation on a stray Enter with no typed intent.
    beforeEach(() => {
        mockNavigate.mockClear();
        mockIndexState.entries = [];
    });

    const activeItems = () => document.querySelectorAll('.command-palette-item.active');

    it('initial state highlights nothing: the capped default list renders with zero .active items', () => {
        mockIndexState.entries = makeEntries(60, 'Fire');

        renderPalette();

        expect(shownItems()).toHaveLength(50);
        expect(hint()).toHaveTextContent('Showing 50 of 60 matches');
        expect(activeItems()).toHaveLength(0);
    });

    it('Enter on an empty query does not navigate: no navigate, no close, palette stays open', () => {
        mockIndexState.entries = makeEntries(60, 'Fire');
        const onClose = vi.fn();
        const { input } = renderPalette(onClose);

        fireEvent.keyDown(input, { key: 'Enter' });

        expect(mockNavigate).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
        expect(document.querySelector('.command-palette-overlay')).toBeInTheDocument();
    });

    it('a whitespace-only query keeps zero .active items and Enter inert', () => {
        mockIndexState.entries = makeEntries(60, 'Fire');
        const { input } = renderPalette();

        typeQuery(input, '   ');

        expect(shownItems()).toHaveLength(50);
        expect(activeItems()).toHaveLength(0);

        fireEvent.keyDown(input, { key: 'Enter' });

        expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('ArrowDown from the initial state activates the first result; Enter navigates to it', () => {
        mockIndexState.entries = makeEntries(5, 'Dragon');
        const onClose = vi.fn();
        const { input } = renderPalette(onClose);

        fireEvent.keyDown(input, { key: 'ArrowDown' });

        const items = shownItems();
        expect(activeItems()).toHaveLength(1);
        expect(document.querySelector('.command-palette-item.active')).toBe(items[0]);

        fireEvent.keyDown(input, { key: 'Enter' });

        expect(onClose).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith('/spells?index=dragon-0');
    });

    it('ArrowUp from the initial state clamps to the first result; Enter navigates to it', () => {
        mockIndexState.entries = makeEntries(5, 'Dragon');
        const onClose = vi.fn();
        const { input } = renderPalette(onClose);

        fireEvent.keyDown(input, { key: 'ArrowUp' });

        const items = shownItems();
        expect(activeItems()).toHaveLength(1);
        expect(document.querySelector('.command-palette-item.active')).toBe(items[0]);

        fireEvent.keyDown(input, { key: 'Enter' });

        expect(onClose).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith('/spells?index=dragon-0');
    });

    it('typing a real query keyboard-selects the first result and Enter navigates to it', () => {
        mockIndexState.entries = makeEntries(5, 'Fire');
        const { input } = renderPalette();

        typeQuery(input, 'fire');

        const items = shownItems();
        expect(activeItems()).toHaveLength(1);
        expect(document.querySelector('.command-palette-item.active')).toBe(items[0]);

        fireEvent.keyDown(input, { key: 'Enter' });

        expect(mockNavigate).toHaveBeenCalledWith('/spells?index=fire-0');
    });

    it('deleting the query back to empty or whitespace clears the selection; Enter goes inert again', () => {
        mockIndexState.entries = makeEntries(5, 'Dragon');
        const { input } = renderPalette();

        typeQuery(input, 'dragon');
        expect(activeItems()).toHaveLength(1);

        typeQuery(input, '');
        expect(activeItems()).toHaveLength(0);

        fireEvent.keyDown(input, { key: 'Enter' });
        expect(mockNavigate).not.toHaveBeenCalled();

        typeQuery(input, '   ');
        expect(activeItems()).toHaveLength(0);

        fireEvent.keyDown(input, { key: 'Enter' });
        expect(mockNavigate).not.toHaveBeenCalled();
    });
});

describe('CommandPalette type badges', () => {
    beforeEach(() => {
        mockNavigate.mockClear();
        mockIndexState.entries = [];
    });

    it('renders the entry type as a visible badge next to the name', () => {
        // Rules-lane entries (e.g. a Background) must be distinguishable by
        // their badge — the palette markup renders entry.type verbatim.
        mockIndexState.entries = [
            { type: 'Monster', name: 'Acolyte', path: '/monsters/search?index=acolyte' },
            { type: 'Background', name: 'Acolyte', path: '/2024/rules/backgrounds?index=acolyte' },
        ];
        const { input } = renderPalette();

        typeQuery(input, 'acolyte');

        const badges = Array.from(document.querySelectorAll('.command-palette-type')).map((el) => el.textContent);
        expect(badges).toEqual(['Monster', 'Background']);
    });
});