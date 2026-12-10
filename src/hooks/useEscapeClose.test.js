import { describe, it, expect, vi } from 'vitest';
import { renderHook, fireEvent } from '@testing-library/react';

import { useEscapeClose } from './useEscapeClose';

// Close-UX backlog item (2026-12-10): the .cover-overlay consumers (Locations
// maps, MonsterCard images) had no keyboard close path. These tests lock the
// shared hook contract; the consumer-level locks live in Locations.test.jsx
// and MonsterCard.test.jsx.
describe('useEscapeClose', () => {
    it('calls onClose on Escape while active', () => {
        const onClose = vi.fn();
        renderHook(() => useEscapeClose(true, onClose));

        fireEvent.keyDown(document, { key: 'Escape' });

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('ignores keys other than Escape', () => {
        const onClose = vi.fn();
        renderHook(() => useEscapeClose(true, onClose));

        fireEvent.keyDown(document, { key: 'Enter' });
        fireEvent.keyDown(document, { key: 'a' });

        expect(onClose).not.toHaveBeenCalled();
    });

    it('is a no-op while inactive — Escape never reaches onClose', () => {
        const onClose = vi.fn();
        renderHook(() => useEscapeClose(false, onClose));

        fireEvent.keyDown(document, { key: 'Escape' });

        expect(onClose).not.toHaveBeenCalled();
    });

    it('stops listening once deactivated', () => {
        const onClose = vi.fn();
        const { rerender } = renderHook(
            ({ active }) => useEscapeClose(active, onClose),
            { initialProps: { active: true } }
        );

        rerender({ active: false });
        fireEvent.keyDown(document, { key: 'Escape' });

        expect(onClose).not.toHaveBeenCalled();
    });

    it('removes the document listener on unmount', () => {
        const onClose = vi.fn();
        const removeSpy = vi.spyOn(document, 'removeEventListener');
        const { unmount } = renderHook(() => useEscapeClose(true, onClose));

        unmount();

        expect(removeSpy).toHaveBeenCalledWith('keydown', expect.any(Function));
        // The removed listener no longer fires.
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(onClose).not.toHaveBeenCalled();
        removeSpy.mockRestore();
    });
});