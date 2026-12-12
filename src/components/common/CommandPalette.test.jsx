import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => ({
    ...(await importOriginal()),
    useNavigate: () => mockNavigate,
}));

// Mutable fixture the mocked hook filters/slices per call, mirroring the real
// hook's contract: { results (capped display slice), totalMatches (true count),
// isLoading (true while any dataset is unresolved — the cold-open window),
// hasError (true once any dataset fetch failed — the index is shortened) }.
const mockIndexState = { entries: [], loading: false, hasError: false };
vi.mock('../../hooks/useSearchIndex', () => ({
    useSearchIndex: vi.fn((query = '', maxResults = 50) => {
        const q = query.trim().toLowerCase();
        const matched = q
            ? mockIndexState.entries.filter((entry) => entry.name.toLowerCase().includes(q))
            : mockIndexState.entries;
        return {
            results: matched.slice(0, maxResults),
            totalMatches: matched.length,
            isLoading: mockIndexState.loading,
            hasError: mockIndexState.hasError,
        };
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
    const rendered = render(<CommandPalette onClose={onClose} />);
    return {
        input: document.querySelector('.command-palette-input'),
        rerender: rendered.rerender,
    };
};

const hint = () => document.querySelector('.command-palette-result-count');
const shownItems = () => document.querySelectorAll('.command-palette-item');
const typeQuery = (input, value) => fireEvent.change(input, { target: { value } });

describe('CommandPalette overflow hint', () => {
    beforeEach(() => {
        mockNavigate.mockClear();
        mockIndexState.entries = [];
        mockIndexState.loading = false;
        mockIndexState.hasError = false;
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
        mockIndexState.loading = false;
        mockIndexState.hasError = false;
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
        mockIndexState.loading = false;
        mockIndexState.hasError = false;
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
        mockIndexState.loading = false;
        mockIndexState.hasError = false;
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

describe('CommandPalette loading affordance', () => {
    // Cold first open: the lazy datasets stream in and the hook reports
    // isLoading — the list region must show the affordance INSTEAD of the
    // partial/empty list as final (run-37 backlog item).
    beforeEach(() => {
        mockNavigate.mockClear();
        mockIndexState.entries = [];
        mockIndexState.loading = false;
        mockIndexState.hasError = false;
    });

    const loadingLine = () => document.querySelector('.command-palette-loading');

    it('renders the loading affordance instead of the list while the index streams in', () => {
        // A partial result set exists behind the flag (60 entries) but must
        // NOT render as final: no items, no "No matches", no truncation footer.
        mockIndexState.entries = makeEntries(60, 'Fire');
        mockIndexState.loading = true;

        renderPalette();

        expect(loadingLine()).toBeInTheDocument();
        expect(shownItems()).toHaveLength(0);
        expect(document.querySelector('.command-palette-empty')).toBeNull();
        expect(hint()).toBeNull();
    });

    it('affordance disappears and the full list renders once loading completes', () => {
        mockIndexState.entries = makeEntries(5, 'Dragon');
        mockIndexState.loading = true;
        const onClose = vi.fn();
        const { rerender } = renderPalette(onClose);

        expect(loadingLine()).toBeInTheDocument();

        mockIndexState.loading = false;
        rerender(<CommandPalette onClose={onClose} />);

        expect(loadingLine()).toBeNull();
        expect(shownItems()).toHaveLength(5);
    });

    it('Enter during loading is inert — no navigation to a partial result', () => {
        mockIndexState.entries = makeEntries(5, 'Dragon');
        mockIndexState.loading = true;
        const onClose = vi.fn();
        const { input } = renderPalette(onClose);

        typeQuery(input, 'dragon');
        fireEvent.keyDown(input, { key: 'Enter' });

        expect(mockNavigate).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
    });

    it('selection invariant holds after loading: typed query selects the top result, Enter navigates', () => {
        mockIndexState.entries = makeEntries(5, 'Dragon');
        mockIndexState.loading = true;
        const onClose = vi.fn();
        const { input, rerender } = renderPalette(onClose);

        typeQuery(input, 'dragon');
        mockIndexState.loading = false;
        rerender(<CommandPalette onClose={onClose} />);

        const items = shownItems();
        expect(document.querySelector('.command-palette-item.active')).toBe(items[0]);

        fireEvent.keyDown(input, { key: 'Enter' });

        expect(onClose).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith('/spells?index=dragon-0');
    });
});

describe('CommandPalette error hint', () => {
    // Run-38 backlog: a failed lazy dataset silently shrinks the index — the
    // footer shows a SHORTER total and a query for the failed dataset's
    // entries reads "No matches" as if the data didn't exist. The hook's
    // hasError flag must surface a visible hint alongside the result set so
    // the gap is attributed to the fetch failure.
    beforeEach(() => {
        mockNavigate.mockClear();
        mockIndexState.entries = [];
        mockIndexState.loading = false;
        mockIndexState.hasError = false;
    });

    const errorHint = () => document.querySelector('.command-palette-error-hint');

    it('renders the unavailable-results hint when a dataset failed', () => {
        mockIndexState.entries = makeEntries(10, 'Dragon');
        mockIndexState.hasError = true;

        renderPalette();

        expect(errorHint()).toBeInTheDocument();
        expect(errorHint()).toHaveTextContent('Some results are unavailable');
    });

    it('renders no hint when every dataset resolved', () => {
        mockIndexState.entries = makeEntries(10, 'Dragon');

        renderPalette();

        expect(errorHint()).toBeNull();
    });

    it('the hint joins the shortened footer count, never replaces it', () => {
        mockIndexState.entries = makeEntries(55, 'Dragon');
        mockIndexState.hasError = true;

        renderPalette();

        expect(shownItems()).toHaveLength(50);
        expect(hint()).toHaveTextContent('Showing 50 of 55 matches');
        expect(errorHint()).toBeInTheDocument();
    });

    it('the empty "No matches" state is suppressed while the hint explains the gap', () => {
        // The run-57 scenario shape: the failed dataset's entries are gone,
        // so the query genuinely finds nothing — but "No matches" would imply
        // the SEARCH found nothing, contradicting the hint that names the real
        // cause. Under hasError the hint stands alone as the only explanation.
        mockIndexState.entries = makeEntries(5, 'Dragon');
        mockIndexState.hasError = true;
        const { input } = renderPalette();

        typeQuery(input, 'zzzz');

        expect(document.querySelector('.command-palette-empty')).toBeNull();
        expect(errorHint()).toBeInTheDocument();
        expect(errorHint()).toHaveTextContent('Some results are unavailable');
    });

    it('the empty state returns once the error clears (recovery reopen)', () => {
        // Suppression is error-scoped: with hasError back to false the same
        // zero-match query renders "No matches" again, as on a healthy tab.
        mockIndexState.entries = makeEntries(5, 'Dragon');
        mockIndexState.hasError = true;
        const { input, rerender } = renderPalette();

        typeQuery(input, 'zzzz');
        expect(document.querySelector('.command-palette-empty')).toBeNull();

        mockIndexState.hasError = false;
        rerender(<CommandPalette onClose={vi.fn()} />);

        expect(document.querySelector('.command-palette-empty')).toBeInTheDocument();
        expect(errorHint()).toBeNull();
    });

    it('renders no hint while the index is still loading (settled-state contract)', () => {
        // A failed dataset settles its loading flag (never pins), but while
        // OTHER datasets still stream the loading affordance owns the list
        // region — the hint joins only once the index settles.
        mockIndexState.entries = makeEntries(5, 'Dragon');
        mockIndexState.loading = true;
        mockIndexState.hasError = true;

        renderPalette();

        expect(document.querySelector('.command-palette-loading')).toBeInTheDocument();
        expect(errorHint()).toBeNull();
    });

    it('the hint clears when the error clears (recovery reopen)', () => {
        mockIndexState.entries = makeEntries(5, 'Dragon');
        mockIndexState.hasError = true;
        const onClose = vi.fn();
        const { rerender } = renderPalette(onClose);
        expect(errorHint()).toBeInTheDocument();

        mockIndexState.hasError = false;
        rerender(<CommandPalette onClose={onClose} />);

        expect(errorHint()).toBeNull();
        expect(shownItems()).toHaveLength(5);
    });
});