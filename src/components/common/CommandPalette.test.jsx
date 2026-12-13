// @maintained-by-ai 2026-12-13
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
const activeItems = () => document.querySelectorAll('.command-palette-item.active');
const typeQuery = (input, value) => fireEvent.change(input, { target: { value } });

beforeEach(() => {
    mockNavigate.mockClear();
    mockIndexState.entries = [];
    mockIndexState.loading = false;
    mockIndexState.hasError = false;
});

describe('CommandPalette overflow hint', () => {
    it('shows both the shown count and the true total when results are truncated', () => {
        mockIndexState.entries = [...makeEntries(55, 'Dragon'), ...makeEntries(5, 'Fire')];
        const { input } = renderPalette();

        typeQuery(input, 'dragon');

        expect(shownItems()).toHaveLength(50);
        expect(hint()).toBeInTheDocument();
        expect(hint()).toHaveTextContent('Showing 50 of 55 matches');
    });

    it('updates live: refining the query removes the hint, clearing restores it', () => {
        // The three footer states in one flow: truncated (hint), fits the cap
        // (no hint), back to the truncated default list (hint again).
        mockIndexState.entries = [...makeEntries(55, 'Dragon'), ...makeEntries(5, 'Fire')];
        const { input } = renderPalette();

        typeQuery(input, 'dragon');
        expect(hint()).toHaveTextContent('Showing 50 of 55 matches');

        typeQuery(input, 'Dragon 14');
        expect(shownItems()).toHaveLength(1);
        expect(hint()).toBeNull();

        typeQuery(input, '');
        expect(shownItems()).toHaveLength(50);
        expect(hint()).toHaveTextContent('Showing 50 of 60 matches');
    });
});

describe('CommandPalette selection and keyboard navigation', () => {
    // Selection invariant: a highlighted (.active) item means Enter will
    // navigate to it. An untouched palette highlights NOTHING, so Enter is
    // inert — no accidental navigation on a stray Enter with no typed intent.
    it('initial state: capped default list with nothing highlighted; Enter is inert', () => {
        mockIndexState.entries = makeEntries(60, 'Fire');
        const onClose = vi.fn();
        const { input } = renderPalette(onClose);

        expect(shownItems()).toHaveLength(50);
        expect(hint()).toHaveTextContent('Showing 50 of 60 matches');
        expect(activeItems()).toHaveLength(0);

        fireEvent.keyDown(input, { key: 'Enter' });

        expect(mockNavigate).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
        expect(document.querySelector('.command-palette-overlay')).toBeInTheDocument();
    });

    it('ArrowDown selection cycles within the shown results only, never past the cap', () => {
        mockIndexState.entries = makeEntries(60, 'Dragon');
        const { input } = renderPalette();

        for (let i = 0; i < 60; i += 1) {
            fireEvent.keyDown(input, { key: 'ArrowDown' });
        }

        const items = shownItems();
        expect(items).toHaveLength(50);
        expect(document.querySelector('.command-palette-item.active')).toBe(items[49]);
    });

    it.each(['ArrowDown', 'ArrowUp'])(
        '%s from the initial state activates the first result; Enter navigates to it',
        (key) => {
            mockIndexState.entries = makeEntries(5, 'Dragon');
            const onClose = vi.fn();
            const { input } = renderPalette(onClose);

            fireEvent.keyDown(input, { key });

            const items = shownItems();
            expect(activeItems()).toHaveLength(1);
            expect(document.querySelector('.command-palette-item.active')).toBe(items[0]);

            fireEvent.keyDown(input, { key: 'Enter' });

            expect(onClose).toHaveBeenCalledTimes(1);
            expect(mockNavigate).toHaveBeenCalledWith('/spells?index=dragon-0');
        }
    );

    it('typing a query keyboard-selects the top-ranked result and Enter closes and navigates to it', () => {
        // The hook ranks results (exact first); the component must put keyboard
        // selection on the FIRST result so Enter picks the top-ranked entry.
        mockIndexState.entries = makeEntries(5, 'Dragon');
        const onClose = vi.fn();
        const { input } = renderPalette(onClose);

        typeQuery(input, 'dragon');

        const items = shownItems();
        expect(items).toHaveLength(5);
        expect(activeItems()).toHaveLength(1);
        expect(document.querySelector('.command-palette-item.active')).toBe(items[0]);

        fireEvent.keyDown(input, { key: 'Enter' });

        expect(onClose).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith('/spells?index=dragon-0');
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

    it('Escape closes the palette without navigating', () => {
        mockIndexState.entries = makeEntries(5, 'Dragon');
        const onClose = vi.fn();
        const { input } = renderPalette(onClose);

        fireEvent.keyDown(input, { key: 'Escape' });

        expect(onClose).toHaveBeenCalledTimes(1);
        expect(mockNavigate).not.toHaveBeenCalled();
    });
});

describe('CommandPalette type badges', () => {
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
    // partial/empty list as final.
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

    it('once loading completes the affordance disappears and the list renders with the top result selected; Enter navigates', () => {
        mockIndexState.entries = makeEntries(5, 'Dragon');
        mockIndexState.loading = true;
        const onClose = vi.fn();
        const { input, rerender } = renderPalette(onClose);

        typeQuery(input, 'dragon');
        expect(loadingLine()).toBeInTheDocument();

        mockIndexState.loading = false;
        rerender(<CommandPalette onClose={onClose} />);

        expect(loadingLine()).toBeNull();
        const items = shownItems();
        expect(items).toHaveLength(5);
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
    const errorHint = () => document.querySelector('.command-palette-error-hint');

    it('renders the unavailable-results hint alongside the shortened footer count, never replacing it', () => {
        mockIndexState.entries = makeEntries(55, 'Dragon');
        mockIndexState.hasError = true;

        renderPalette();

        expect(shownItems()).toHaveLength(50);
        expect(hint()).toHaveTextContent('Showing 50 of 55 matches');
        expect(errorHint()).toBeInTheDocument();
        expect(errorHint()).toHaveTextContent('Some results are unavailable');
    });

    it('renders no hint when every dataset resolved', () => {
        mockIndexState.entries = makeEntries(10, 'Dragon');

        renderPalette();

        expect(errorHint()).toBeNull();
    });

    it('the empty "No matches" state is suppressed while the hint explains the gap, and both recover once the error clears', () => {
        // The run-57 scenario shape: the failed dataset's entries are gone,
        // so the query genuinely finds nothing — but "No matches" would imply
        // the SEARCH found nothing, contradicting the hint that names the real
        // cause. Under hasError the hint stands alone; with the error cleared
        // the same zero-match query renders "No matches" again as on a healthy
        // tab.
        mockIndexState.entries = makeEntries(5, 'Dragon');
        mockIndexState.hasError = true;
        const onClose = vi.fn();
        const { input, rerender } = renderPalette(onClose);

        typeQuery(input, 'zzzz');
        expect(document.querySelector('.command-palette-empty')).toBeNull();
        expect(errorHint()).toBeInTheDocument();
        expect(errorHint()).toHaveTextContent('Some results are unavailable');

        mockIndexState.hasError = false;
        rerender(<CommandPalette onClose={onClose} />);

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
});