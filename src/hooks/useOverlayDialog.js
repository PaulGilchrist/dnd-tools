import { useEffect, useRef } from 'react';

// Focusable-element vocabulary for the overlay focus trap. The standard modal
// set; role="button"/tabIndex="0" toggles (the cardToggleProps pattern) match
// the last selector.
const FOCUSABLE_SELECTOR = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Dialog contract for the full-screen .cover-overlay consumers (MonsterCard's
 * monster image, Locations' map). The overlay is modal-like — fixed full
 * viewport above the page, click/Escape-close — but pre-fix it carried no
 * dialog semantics and no focus management (run-48 backlog): zero focusables
 * inside, document.activeElement stayed BODY on open, and Tab moved focus to
 * page content BEHIND the overlay.
 *
 * The consumer spreads `dialogProps` on the .cover-overlay div — it carries
 * role="dialog" + aria-modal, the ref, and the Tab-trap onKeyDown (the div
 * ALSO gets the consumer's aria-label with the entity name and its
 * click-to-close onClick) — renders a close button (the overlay's only
 * focusable; its click, and its Enter/Space activation, bubble to the
 * surface's onClick), and wires:
 *  - `rememberOpener(event)` in the open handler, so `dismiss` can return
 *    focus to the element that opened the overlay (still-mounted check)
 *  - `useEscapeClose(isOpen, dismiss)` keeps the Escape contract
 *
 * Focus moves INTO the overlay's first focusable on open; Tab/Shift+Tab wrap
 * inside so focus never escapes to content behind; `dismiss` closes via the
 * consumer's onDismiss and refocuses the remembered opener.
 */
export function useOverlayDialog(isOpen, onDismiss) {
    const overlayRef = useRef(null);
    const openerRef = useRef(null);

    // Focus into the overlay on open — the close button is the first (only)
    // focusable, so activeElement is never BODY while the overlay is open.
    useEffect(() => {
        if (!isOpen) {
            return undefined;
        }
        overlayRef.current?.querySelector(FOCUSABLE_SELECTOR)?.focus();
    }, [isOpen]);

    // Capture the opening element (the monster thumbnail / location Image
    // button) so dismiss can hand focus back to it.
    const rememberOpener = (event) => {
        openerRef.current = event?.currentTarget || null;
    };

    // Tab trap: wrap inside the overlay's focusables so focus never reaches
    // the page content behind the modal surface (the pre-fix escape moved it
    // to controls like the monster lane's filter inputs).
    const trapKeyDown = (event) => {
        if (event.key !== 'Tab' || !overlayRef.current) {
            return;
        }
        const focusables = Array.from(overlayRef.current.querySelectorAll(FOCUSABLE_SELECTOR));
        if (focusables.length === 0) {
            event.preventDefault();
            return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const activeElement = document.activeElement;
        const outside = !overlayRef.current.contains(activeElement);
        const wrapsForward = !event.shiftKey && (outside || activeElement === last);
        const wrapsBackward = event.shiftKey && (outside || activeElement === first);
        if (wrapsForward || wrapsBackward) {
            event.preventDefault();
            (wrapsForward ? first : last).focus();
        }
    };

    // Close via the consumer's state clear, then return focus to the opener —
    // but only while it is still mounted (a back-button card collapse can
    // unmount the thumbnail / Image button under an open overlay).
    const dismiss = () => {
        onDismiss();
        const opener = openerRef.current;
        openerRef.current = null;
        if (opener && opener.isConnected) {
            opener.focus();
        }
    };

    return {
        dialogProps: {
            ref: overlayRef,
            role: 'dialog',
            'aria-modal': true,
            onKeyDown: trapKeyDown,
        },
        rememberOpener,
        dismiss,
    };
}