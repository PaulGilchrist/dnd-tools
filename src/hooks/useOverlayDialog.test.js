// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

import { useOverlayDialog } from './useOverlayDialog';

// Dedicated contract lock for the shared overlay-dialog hook (run1#44 tidy-up
// item 4/22). The hook backs both .cover-overlay consumers (MonsterCard's
// monster image, Locations' map); before this file the contract was locked
// only twice by parallel consumer locks. Those consumers now keep a wiring
// smoke (MonsterCard.test.jsx) / the full consumer lock (Locations.overlayDialog
// .test.jsx); the hook's OWN behavior is pinned here.
//
// The hook drives real DOM through its dialogProps.ref — focus-into on open,
// the Tab trap, and focus return on dismiss — so renderHook alone (which leaves
// the ref null) cannot exercise them. These tests mount real nodes and attach
// them to the ref object the hook returns, then flip `isOpen` so the open
// effect runs against a real surface. That mirrors the consumers' conditional
// render (`{isOpen && <div ref=…>}`) faithfully at the hook layer; the React
// ref-attachment + event-spreading layer is locked by the consumer tests.
// Style follows the sibling renderHook hooks (useEscapeClose.test.js).

// Nodes a test mounts, torn down afterwards so a leftover node or a stale
// activeElement never leaks into the next test.
let mountedNodes = [];

const mount = (node) => {
    document.body.appendChild(node);
    mountedNodes.push(node);
    return node;
};

// The overlay surface the consumers render (.cover-overlay) carrying
// `focusableCount` focusable children. The first mirrors the consumers' close
// button — the overlay's only focusable in production.
const buildOverlay = (focusableCount = 1) => {
    const overlay = document.createElement('div');
    overlay.className = 'cover-overlay';
    const focusables = [];
    for (let i = 0; i < focusableCount; i += 1) {
        const button = document.createElement('button');
        button.type = 'button';
        if (i === 0) {
            button.className = 'cover-overlay-close';
            button.setAttribute('aria-label', 'Close');
        }
        overlay.appendChild(button);
        focusables.push(button);
    }
    mount(overlay);
    return { overlay, focusables };
};

// A standalone opener button (the monster thumbnail / location Image button the
// consumers hand to rememberOpener).
const buildOpener = () => mount(document.createElement('button'));

// Render the hook CLOSED, attach a built overlay to its dialogProps.ref, and
// return the render utils plus the DOM handles. The ref object is stable
// (useRef), so attaching before the open rerender is what the open effect reads.
const renderWithOverlay = (focusableCount = 1) => {
    const onDismiss = vi.fn();
    const utils = renderHook(({ isOpen }) => useOverlayDialog(isOpen, onDismiss), {
        initialProps: { isOpen: false },
    });
    const { overlay, focusables } = buildOverlay(focusableCount);
    utils.result.current.dialogProps.ref.current = overlay;
    return { ...utils, onDismiss, overlay, focusables };
};

// Dispatch a Tab (optionally Shift+Tab) keydown through the hook's trap
// handler and return the event so the test can assert defaultPrevented.
const pressTab = (result, shiftKey = false) => {
    const event = new KeyboardEvent('keydown', {
        key: 'Tab',
        shiftKey,
        bubbles: true,
        cancelable: true,
    });
    act(() => {
        result.current.dialogProps.onKeyDown(event);
    });
    return event;
};

afterEach(() => {
    // Blur while nodes are still attached, then drop them; resets focus so no
    // test inherits another's activeElement.
    if (document.activeElement && document.activeElement !== document.body) {
        document.activeElement.blur();
    }
    mountedNodes.forEach((node) => node.remove());
    mountedNodes = [];
});

describe('useOverlayDialog', () => {
    it('returns dialogProps carrying dialog semantics, the overlay ref and the Tab-trap handler', () => {
        const { result } = renderHook(() => useOverlayDialog(false, vi.fn()));
        const { dialogProps, rememberOpener, dismiss } = result.current;
        expect(dialogProps.role).toBe('dialog');
        expect(dialogProps['aria-modal']).toBe(true);
        expect(dialogProps.ref.current).toBeNull();
        expect(typeof dialogProps.onKeyDown).toBe('function');
        expect(typeof rememberOpener).toBe('function');
        expect(typeof dismiss).toBe('function');
    });

    it('moves focus to the first focusable inside the overlay when it opens', () => {
        const utils = renderWithOverlay();
        utils.rerender({ isOpen: true });
        expect(document.activeElement).toBe(utils.focusables[0]);
    });

    it('leaves focus untouched while closed — the open effect is a no-op', () => {
        const utils = renderWithOverlay();
        // Mounting closed runs the effect, which returns before touching focus.
        expect(document.activeElement).toBe(document.body);
        expect(document.activeElement).not.toBe(utils.focusables[0]);
    });

    it('rememberOpener captures the opener and dismiss returns focus to it', () => {
        const onDismiss = vi.fn();
        const { result } = renderHook(() => useOverlayDialog(true, onDismiss));
        const opener = buildOpener();
        act(() => {
            result.current.rememberOpener({ currentTarget: opener });
            result.current.dismiss();
        });
        expect(onDismiss).toHaveBeenCalledTimes(1);
        expect(document.activeElement).toBe(opener);
    });

    it('dismiss does not throw and skips the focus return when the opener unmounted', () => {
        const onDismiss = vi.fn();
        const { result } = renderHook(() => useOverlayDialog(true, onDismiss));
        const opener = buildOpener();
        act(() => {
            result.current.rememberOpener({ currentTarget: opener });
        });
        // The opener leaves the DOM (the back-button card-collapse scenario).
        opener.remove();
        expect(() => {
            act(() => {
                result.current.dismiss();
            });
        }).not.toThrow();
        expect(onDismiss).toHaveBeenCalledTimes(1);
        expect(document.activeElement).not.toBe(opener);
    });

    it('dismiss clears the remembered opener so a later dismiss does not re-focus it', () => {
        const onDismiss = vi.fn();
        const { result } = renderHook(() => useOverlayDialog(true, onDismiss));
        const opener = buildOpener();
        act(() => {
            result.current.rememberOpener({ currentTarget: opener });
            result.current.dismiss();
        });
        expect(document.activeElement).toBe(opener);

        const other = buildOpener();
        other.focus();
        act(() => {
            result.current.dismiss();
        });
        expect(document.activeElement).toBe(other);
        expect(onDismiss).toHaveBeenCalledTimes(2);
    });

    it('the Tab trap is inert before the overlay ref is attached', () => {
        const { result } = renderHook(() => useOverlayDialog(true, vi.fn()));
        const event = pressTab(result);
        expect(event.defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(document.body);
    });

    it('the Tab trap ignores non-Tab keys', () => {
        const utils = renderWithOverlay();
        utils.rerender({ isOpen: true });
        const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
        act(() => {
            utils.result.current.dialogProps.onKeyDown(event);
        });
        expect(event.defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(utils.focusables[0]);
    });

    it('Tab from the last focusable wraps forward to the first', () => {
        const utils = renderWithOverlay(3);
        utils.rerender({ isOpen: true });
        const { focusables } = utils;
        focusables[focusables.length - 1].focus();
        const event = pressTab(utils.result);
        expect(event.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(focusables[0]);
    });

    it('Shift+Tab from the first focusable wraps backward to the last', () => {
        const utils = renderWithOverlay(3);
        utils.rerender({ isOpen: true });
        const { focusables } = utils;
        focusables[0].focus();
        const event = pressTab(utils.result, true);
        expect(event.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(focusables[focusables.length - 1]);
    });

    it('Tab with focus outside the overlay pulls it into the first focusable', () => {
        const utils = renderWithOverlay(2);
        utils.rerender({ isOpen: true });
        buildOpener().focus();
        const event = pressTab(utils.result);
        expect(event.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(utils.focusables[0]);
    });

    it('Shift+Tab with focus outside the overlay pulls it into the last focusable', () => {
        const utils = renderWithOverlay(2);
        utils.rerender({ isOpen: true });
        buildOpener().focus();
        const event = pressTab(utils.result, true);
        expect(event.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(utils.focusables[utils.focusables.length - 1]);
    });

    it('with the single close-button focusable (the consumer shape), Tab wraps onto itself', () => {
        const utils = renderWithOverlay(1);
        utils.rerender({ isOpen: true });
        const { focusables } = utils;
        // Open already landed focus on the only focusable.
        expect(document.activeElement).toBe(focusables[0]);
        const event = pressTab(utils.result);
        expect(event.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(focusables[0]);
    });

    it('Tab is prevented when the overlay has no focusables', () => {
        const utils = renderWithOverlay(0);
        utils.rerender({ isOpen: true });
        const event = pressTab(utils.result);
        expect(event.defaultPrevented).toBe(true);
    });

    it('skips disabled controls when choosing the focus target', () => {
        const { result, rerender } = renderHook(
            ({ isOpen }) => useOverlayDialog(isOpen, vi.fn()),
            { initialProps: { isOpen: false } }
        );
        const overlay = document.createElement('div');
        const disabled = document.createElement('button');
        disabled.disabled = true;
        const enabled = document.createElement('button');
        overlay.appendChild(disabled);
        overlay.appendChild(enabled);
        mount(overlay);
        result.current.dialogProps.ref.current = overlay;
        rerender({ isOpen: true });
        // FOCUSABLE_SELECTOR's button:not([disabled]) — focus lands on the
        // enabled control, never the disabled one.
        expect(document.activeElement).toBe(enabled);
    });
});