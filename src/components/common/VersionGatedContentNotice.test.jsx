import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import VersionGatedContentNotice from './VersionGatedContentNotice';

// Pure-props notice (no context reads) — mirrors the DeepLinkHiddenNotice
// contract: role=status alert, scoped testids, user-initiated action.
describe('VersionGatedContentNotice', () => {
    it('renders the 2024 wording and a switch-to-2024 action for content from the 2024 rules', () => {
        const onSwitchVersion = vi.fn();
        render(
            <VersionGatedContentNotice
                targetName="Arcane Vigor"
                contentVersion="2024"
                currentVersion="5e"
                onSwitchVersion={onSwitchVersion}
            />
        );

        const notice = screen.getByTestId('version-gated-content-notice');
        expect(notice).toBeInTheDocument();
        expect(notice).toHaveClass('alert', 'alert-warning');
        expect(notice).toHaveAttribute('role', 'status');
        expect(notice).toHaveTextContent('Arcane Vigor');
        expect(notice).toHaveTextContent('2024 rules');
        expect(notice).toHaveTextContent('The app is set to 5e');
        // Must NOT use the filter-reset notice wording (AC: version-aware text)
        expect(notice).not.toHaveTextContent('hidden by your current filters');

        const button = screen.getByTestId('version-gated-switch');
        expect(button).toHaveTextContent('Switch to 2024');
        fireEvent.click(button);
        expect(onSwitchVersion).toHaveBeenCalledTimes(1);
    });

    it('renders the 5e wording and a switch-to-5e action for content from the 5e rules', () => {
        const onSwitchVersion = vi.fn();
        render(
            <VersionGatedContentNotice
                targetName="Acid Arrow"
                contentVersion="5e"
                currentVersion="2024"
                onSwitchVersion={onSwitchVersion}
            />
        );

        const notice = screen.getByTestId('version-gated-content-notice');
        expect(notice).toHaveTextContent('Acid Arrow');
        expect(notice).toHaveTextContent('5e rules');
        expect(notice).toHaveTextContent('The app is set to 2024');
        expect(screen.getByTestId('version-gated-switch')).toHaveTextContent('Switch to 5e');

        fireEvent.click(screen.getByTestId('version-gated-switch'));
        expect(onSwitchVersion).toHaveBeenCalledTimes(1);
    });

    // Regression: bug-print-state-notice-buttons-leak — the button renders
    // inside the .alert notice OUTSIDE any .card, so print.css's .card-
    // scoped hide rules never reached it and the interactive button printed.
    // The no-print utility class (print.css: body .no-print { display: none })
    // is the lock; the notice text still prints (informational).
    it('marks the switch button no-print so it stays out of print output', () => {
        render(
            <VersionGatedContentNotice
                targetName="Arcane Vigor"
                contentVersion="2024"
                currentVersion="5e"
                onSwitchVersion={vi.fn()}
            />
        );

        expect(screen.getByTestId('version-gated-switch')).toHaveClass('no-print');
    });
});