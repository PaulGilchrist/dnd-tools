// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { cardToggleProps } from './cardToggleProps';

// The shared keyboard-toggle contract (run-48 card-header pattern): every card
// lane spreads these props onto its header element, so the contract itself is
// locked here once — role/tabIndex/aria + Enter/Space keydown with
// preventDefault + the lane's toggle as onClick. Live wiring on real lanes is
// pinned in PlayerClass2024Header.test.jsx / MonsterCard.test.jsx; the
// keyboard/aria contract itself belongs here.

describe('cardToggleProps', () => {
    const Harness = ({ isExpanded, onToggle }) => (
        <div {...cardToggleProps(isExpanded, onToggle)}>toggle me</div>
    );

    it('exposes the ARIA button contract: role, tabIndex, aria-expanded, toggle', () => {
        const onToggle = vi.fn();
        const props = cardToggleProps(true, onToggle);

        expect(props.role).toBe('button');
        expect(props.tabIndex).toBe(0);
        expect(props['aria-expanded']).toBe(true);
        expect(props.onClick).toBe(onToggle);
        expect(cardToggleProps(false, onToggle)['aria-expanded']).toBe(false);
    });

    it.each([['Enter'], [' ']])('keydown on "%s" toggles, prevents default, forwards the event', (key) => {
        const onToggle = vi.fn();
        render(<Harness isExpanded={false} onToggle={onToggle} />);

        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        screen.getByText('toggle me').dispatchEvent(event);

        expect(onToggle).toHaveBeenCalledTimes(1);
        expect(event.defaultPrevented).toBe(true);

        // The triggering event reaches the toggle with the surface lanes rely
        // on (e.g. stopPropagation wrappers, key checks) — not a bare call.
        const [forwarded] = onToggle.mock.calls[0];
        expect(forwarded.key).toBe(key);
        expect(typeof forwarded.stopPropagation).toBe('function');
    });

    it('ignores other keys without preventing default or toggling', () => {
        const onToggle = vi.fn();
        render(<Harness isExpanded={false} onToggle={onToggle} />);
        const el = screen.getByText('toggle me');

        for (const key of ['a', 'Escape', 'ArrowDown', 'Tab']) {
            const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
            el.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(false);
        }
        expect(onToggle).not.toHaveBeenCalled();
    });

    it('click is the lane toggle itself (mouse contract preserved)', () => {
        const onToggle = vi.fn();
        render(<Harness isExpanded={false} onToggle={onToggle} />);

        fireEvent.click(screen.getByText('toggle me'));
        expect(onToggle).toHaveBeenCalledTimes(1);
    });
});