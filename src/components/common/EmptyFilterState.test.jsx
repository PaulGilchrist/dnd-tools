import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import EmptyFilterState from './EmptyFilterState';

// Shared filter-empty state (2026-12-10 empty-state-parity backlog): every
// filter lane renders THIS component on a genuine zero-match, so the
// wording family + Reset affordance are locked here once instead of per lane.
describe('EmptyFilterState', () => {
    it('renders the subject-named title and supporting message (role=status)', () => {
        render(<EmptyFilterState subject="monsters" onReset={vi.fn()} />);

        const status = screen.getByRole('status');
        expect(status).toHaveTextContent('No monsters match your filters');
        expect(status).toHaveTextContent('Try broadening your search or resetting the filters.');
    });

    it('renders a Reset filters button that calls onReset', () => {
        const onReset = vi.fn();
        render(<EmptyFilterState subject="magic items" onReset={onReset} />);

        fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
        expect(onReset).toHaveBeenCalledTimes(1);
    });

    it('the spells wording is verbatim the pre-shared-component empty state', () => {
        render(<EmptyFilterState subject="spells" onReset={vi.fn()} />);

        // Locked verbatim: Spells.jsx adopted this component with no wording
        // change (empty-state-parity acceptance criterion — the three new
        // lanes must match spells' UX, and spells itself must not regress).
        expect(screen.getByRole('status')).toHaveTextContent('No spells match your filters');
        expect(screen.getByText('Try broadening your search or resetting the filters.')).toBeInTheDocument();
    });
});