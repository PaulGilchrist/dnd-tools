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
    });

    it('offers a reveal button that invokes onReveal', () => {
        const onReveal = vi.fn();
        render(<DeepLinkHiddenNotice targetName="Longsword" onReveal={onReveal} />);
        fireEvent.click(screen.getByTestId('deep-link-reveal'));
        expect(onReveal).toHaveBeenCalledTimes(1);
    });
});