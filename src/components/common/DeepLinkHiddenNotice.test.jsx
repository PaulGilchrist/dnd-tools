// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import DeepLinkHiddenNotice from './DeepLinkHiddenNotice';

describe('DeepLinkHiddenNotice', () => {
    it('states that the target is hidden by the current filters', () => {
        render(<DeepLinkHiddenNotice targetName="Wall of Fire" onReveal={vi.fn()} />);
        const notice = screen.getByTestId('deep-link-hidden-notice');
        expect(notice).toBeInTheDocument();
        expect(notice).toHaveTextContent('Wall of Fire');
        expect(notice).toHaveTextContent('hidden by your current filters');
        // The notice promises the consequence of revealing — lock it, since
        // lanes only reset filters via this user-initiated action.
        expect(notice).toHaveTextContent('Revealing resets them');
    });

    it('offers a reveal button that invokes onReveal', () => {
        const onReveal = vi.fn();
        render(<DeepLinkHiddenNotice targetName="Longsword" onReveal={onReveal} />);
        fireEvent.click(screen.getByTestId('deep-link-reveal'));
        expect(onReveal).toHaveBeenCalledTimes(1);
    });

    // Regression: bug-print-state-notice-buttons-leak — the button renders
    // inside the .alert notice OUTSIDE any .card, so print.css's .card-
    // scoped hide rules never reached it and the interactive button printed.
    // The no-print utility class (print.css: body .no-print { display: none })
    // is the lock; the notice text still prints (informational).
    it('marks the Reveal button no-print so it stays out of print output', () => {
        render(<DeepLinkHiddenNotice targetName="Fire Bolt" onReveal={vi.fn()} />);

        expect(screen.getByTestId('deep-link-reveal')).toHaveClass('no-print');
    });
});