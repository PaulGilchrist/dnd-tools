// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import VersionGatedContentNotice from './VersionGatedContentNotice';

// Pure-props notice (no context reads) — mirrors the DeepLinkHiddenNotice
// contract: role=status alert, scoped testids, user-initiated action.
describe('VersionGatedContentNotice', () => {
    // Both gating directions share one execution path: the notice names the
    // target, states which rules it belongs to, states the active version that
    // gates it, and offers a switch back to the content's version.
    it.each([
        { contentVersion: '2024', currentVersion: '5e', targetName: 'Arcane Vigor' },
        { contentVersion: '5e', currentVersion: '2024', targetName: 'Acid Arrow' },
    ])(
        'gated $contentVersion "$targetName" while app is on $currentVersion',
        ({ contentVersion, currentVersion, targetName }) => {
            const onSwitchVersion = vi.fn();
            render(
                <VersionGatedContentNotice
                    targetName={targetName}
                    contentVersion={contentVersion}
                    currentVersion={currentVersion}
                    onSwitchVersion={onSwitchVersion}
                />
            );

            const notice = screen.getByTestId('version-gated-content-notice');
            expect(notice).toBeInTheDocument();
            expect(notice).toHaveClass('alert', 'alert-warning');
            expect(notice).toHaveAttribute('role', 'status');
            expect(notice).toHaveTextContent(targetName);
            expect(notice).toHaveTextContent(`${contentVersion} rules`);
            expect(notice).toHaveTextContent(`The app is set to ${currentVersion}`);
            // Must NOT use the filter-reset notice wording (AC: version-aware text)
            expect(notice).not.toHaveTextContent('hidden by your current filters');

            const button = screen.getByTestId('version-gated-switch');
            expect(button).toHaveTextContent(`Switch to ${contentVersion}`);
            fireEvent.click(button);
            expect(onSwitchVersion).toHaveBeenCalledTimes(1);
        }
    );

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