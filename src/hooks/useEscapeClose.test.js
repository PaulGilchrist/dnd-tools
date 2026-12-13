// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi } from 'vitest';
import { renderHook, fireEvent } from '@testing-library/react';

import { useEscapeClose } from './useEscapeClose';

// Close-UX backlog item (2026-12-10): the .cover-overlay consumers (Locations
// maps, MonsterCard images) had no keyboard close path. These tests lock the
// shared hook contract; the consumer-level locks live in Locations.test.jsx
// and MonsterCard.test.jsx.
describe('useEscapeClose', () => {
    it('fires onClose on Escape and only Escape, while active', () => {
        const onClose = vi.fn();
        renderHook(() => useEscapeClose(true, onClose));

        fireEvent.keyDown(document, { key: 'Enter' });
        fireEvent.keyDown(document, { key: 'a' });
        expect(onClose).not.toHaveBeenCalled();

        fireEvent.keyDown(document, { key: 'Escape' });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('attaches the listener only while active: no-op inactive, live on reactivation, silent after deactivation', () => {
        const onClose = vi.fn();
        const { rerender } = renderHook(
            ({ active }) => useEscapeClose(active, onClose),
            { initialProps: { active: false } }
        );

        fireEvent.keyDown(document, { key: 'Escape' });
        expect(onClose).not.toHaveBeenCalled();

        rerender({ active: true });
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(onClose).toHaveBeenCalledTimes(1);

        rerender({ active: false });
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('stops responding to Escape after unmount', () => {
        const onClose = vi.fn();
        const { unmount } = renderHook(() => useEscapeClose(true, onClose));

        unmount();
        fireEvent.keyDown(document, { key: 'Escape' });

        expect(onClose).not.toHaveBeenCalled();
    });
});
