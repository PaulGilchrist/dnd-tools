import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';

// Regression (bug-dice-roller-load-error-no-dismiss): when a die's 3D asset
// fails to load (GLB / dice-faces.json), the error message rendered with NO way
// to dismiss it — no close button, Escape was a no-op, and the projected
// hit-box stayed 0x0 because the scene never places it (this.die is null). The
// error state now renders a dismiss button and closes on Escape.
//
// The real DiceScene needs WebGL, so it is mocked here and the roll callbacks
// are driven directly (the error path is exactly what this regression locks).
// The mutable-state object is closed over by the vi.mock factory and read
// lazily inside roll(), mirroring the *.dataError.test.jsx convention.
const sceneState = { error: null };

vi.mock('./diceScene', () => ({
    DiceScene: class MockDiceScene {
        roll(dieType, callbacks) {
            if (sceneState.error) {
                callbacks.onError?.(sceneState.error);
            }
        }
        dispose() {}
    },
}));

import DiceStage from './DiceStage';

// The error text lives in a <span> inside the `.dice-stage-message` chip; the
// dismiss control is a sibling of that span. getByText matches direct text
// children, so it resolves the span — walk up to the chip to scope the query.
const findErrorChip = async () => {
    const message = await screen.findByText('Failed to fetch');
    return message.closest('.dice-stage-message');
};

describe('DiceStage — die asset load error', () => {
    beforeEach(() => {
        sceneState.error = null;
    });

    it('renders the error message when the asset load fails', async () => {
        sceneState.error = new Error('Failed to fetch');
        render(<DiceStage dieType="d8" rollToken={1} onDismiss={vi.fn()} />);

        const chip = await findErrorChip();
        expect(chip).toHaveTextContent('Failed to fetch');
    });

    it('renders a dismiss control inside the error message', async () => {
        sceneState.error = new Error('Failed to fetch');
        render(<DiceStage dieType="d8" rollToken={1} onDismiss={vi.fn()} />);

        const chip = await findErrorChip();
        expect(within(chip).getByRole('button', { name: 'Dismiss' })).toBeInTheDocument();
    });

    it('calls onDismiss when the error dismiss control is clicked', async () => {
        sceneState.error = new Error('Failed to fetch');
        const onDismiss = vi.fn();
        render(<DiceStage dieType="d8" rollToken={1} onDismiss={onDismiss} />);

        const chip = await findErrorChip();
        fireEvent.click(within(chip).getByRole('button', { name: 'Dismiss' }));

        expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it('calls onDismiss on Escape while the error is showing', async () => {
        sceneState.error = new Error('Failed to fetch');
        const onDismiss = vi.fn();
        render(<DiceStage dieType="d8" rollToken={1} onDismiss={onDismiss} />);

        await findErrorChip();
        fireEvent.keyDown(document, { key: 'Escape' });

        expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it('does not render the error dismiss control when the roll does not fail', () => {
        render(<DiceStage dieType="d8" rollToken={1} onDismiss={vi.fn()} />);

        expect(screen.queryByText('Failed to fetch')).toBeNull();
        expect(document.querySelector('.dice-stage-message')).toBeNull();
        expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull();
    });

    // Escape is scoped to the error state — a rolled die is still dismissed by
    // clicking its hit-box, so Escape must stay inert while no error is shown.
    it('leaves Escape inert while no error is showing', () => {
        const onDismiss = vi.fn();
        render(<DiceStage dieType="d8" rollToken={1} onDismiss={onDismiss} />);

        fireEvent.keyDown(document, { key: 'Escape' });

        expect(onDismiss).not.toHaveBeenCalled();
    });
});