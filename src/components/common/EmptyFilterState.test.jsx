// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import EmptyFilterState from './EmptyFilterState';

// Shared filter-empty state (2026-12-10 empty-state-parity backlog): every
// filter lane renders THIS component on a genuine zero-match, so the
// wording family + Reset affordance are locked here once instead of per lane.
// The spells-verbatim parity criterion is locked lane-side in
// spells/Spells.test.jsx (wording rendered verbatim through the lane).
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

    // Regression: bug-print-state-notice-buttons-leak — the button renders
    // inside .state-message OUTSIDE any .card, so print.css's .card-scoped
    // hide rules (body .card button) never reached it and the interactive
    // button printed. The no-print utility class (print.css: body .no-print
    // { display: none }) is the lock; the message text still prints.
    it('marks the Reset filters button no-print so it stays out of print output', () => {
        render(<EmptyFilterState subject="spells" onReset={vi.fn()} />);

        expect(screen.getByRole('button', { name: /reset filters/i })).toHaveClass('no-print');
    });

    // Optional hint line (2026-12-11 inverted-level-range backlog): a lane
    // with a self-explanatory empty cause passes `hint` — rendered inside the
    // same role=status region, between the message and the Reset button.
    it('renders the optional hint line when provided, standard copy unchanged', () => {
        render(
            <EmptyFilterState
                subject="spells"
                onReset={vi.fn()}
                hint="Your minimum level (9) is higher than your maximum level (5)."
            />
        );

        const status = screen.getByRole('status');
        expect(status).toHaveTextContent('Your minimum level (9) is higher than your maximum level (5).');
        expect(status).toHaveTextContent('No spells match your filters');
        expect(status).toHaveTextContent('Try broadening your search or resetting the filters.');
    });

    it('renders no extra text line when the hint prop is omitted', () => {
        render(<EmptyFilterState subject="equipment items" onReset={vi.fn()} />);

        // Additive-prop safety lock: every lane that does NOT pass a hint
        // renders the pre-hint DOM exactly — the message is the ONLY
        // .state-text line, no phantom explanation.
        expect(screen.getByRole('status').querySelectorAll('.state-text')).toHaveLength(1);
    });
});