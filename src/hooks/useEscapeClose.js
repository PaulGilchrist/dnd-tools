import { useEffect } from 'react';

// Escape-to-close for full-screen overlays (the .cover-overlay consumers:
// Locations maps, MonsterCard images). The document-level keydown listener is
// attached ONLY while `active`, so Escape with no overlay open is a no-op
// (backlog 2026-12-10: neither consumer had a keyboard close path). Mirrors
// the CommandPalette's Escape contract, but on `document` instead of an input
// because the overlay surface itself owns the interaction.
export function useEscapeClose(active, onClose) {
    useEffect(() => {
        if (!active) {
            return undefined;
        }
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [active, onClose]);
}