// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import FilterResetControl from './FilterResetControl';

// Shared in-form reset control (2026-12-13 QA backlog): every filter lane
// renders THIS inside its filter form, gated on NON-DEFAULT filter +
// results-present. The gating contract (zero noise at defaults / zero
// duplication on a zero-match, where EmptyFilterState carries the sole
// affordance) and the reset wiring are locked here once; the per-lane
// renders + persistence are locked in the sibling <Lane>.filterReset.test.jsx
// files. The stable probe selector is data-testid="filter-reset-control".
const DEFAULTS = { name: '', status: 'All' };

describe('FilterResetControl', () => {
    it('renders nothing at defaults — the default state gains zero noise', () => {
        const { container } = render(
            <FilterResetControl filter={{ ...DEFAULTS }} defaults={DEFAULTS} hasResults onReset={vi.fn()} />
        );

        expect(container.firstChild).toBeNull();
        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
    });

    it('renders nothing when non-default but the roster is empty — EmptyFilterState carries the sole affordance', () => {
        render(
            <FilterResetControl filter={{ ...DEFAULTS, name: 'zzqx' }} defaults={DEFAULTS} hasResults={false} onReset={vi.fn()} />
        );

        expect(screen.queryByTestId('filter-reset-control')).not.toBeInTheDocument();
    });

    it('renders the Reset filters button when non-default with results, styled in the EmptyFilterState family', () => {
        render(
            <FilterResetControl filter={{ ...DEFAULTS, name: 'fire' }} defaults={DEFAULTS} hasResults onReset={vi.fn()} />
        );

        const button = screen.getByRole('button', { name: /reset filters/i });
        // EmptyFilterState's Reset styling family + the stable probe class.
        expect(button).toHaveClass('btn', 'btn-sm', 'btn-outline-primary', 'no-print', 'filter-reset-control');
        expect(button).toHaveAttribute('data-testid', 'filter-reset-control');
    });

    it('calls the lane\'s reset handler on click (the same handler EmptyFilterState uses)', () => {
        const onReset = vi.fn();
        render(
            <FilterResetControl filter={{ ...DEFAULTS, name: 'fire' }} defaults={DEFAULTS} hasResults onReset={onReset} />
        );

        fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));

        expect(onReset).toHaveBeenCalledTimes(1);
    });
});