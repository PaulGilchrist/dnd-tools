import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import DiceRoller from './DiceRoller';

// The real stage needs WebGL; the bar only cares that a stage appears with the
// right die and that dismissal clears it.
vi.mock('./DiceStage', () => ({
    default: ({ dieType, onDismiss }) => (
        <div data-testid="dice-stage" data-die={dieType}>
            <button type="button" data-testid="stage-dismiss" onClick={onDismiss}>dismiss</button>
        </div>
    ),
}));

describe('DiceRoller', () => {
    it('renders a button for each of the six die types', () => {
        render(<DiceRoller />);
        for (const type of ['d4', 'd6', 'd8', 'd10', 'd12', 'd20']) {
            expect(screen.getByRole('button', { name: `Roll a ${type}` })).toBeTruthy();
        }
    });

    it('starts with no die on screen', () => {
        render(<DiceRoller />);
        expect(screen.queryByTestId('dice-stage')).toBeNull();
    });

    it('shows the stage when a die type is clicked', async () => {
        render(<DiceRoller />);
        fireEvent.click(screen.getByRole('button', { name: 'Roll a d20' }));
        const stage = await screen.findByTestId('dice-stage');
        expect(stage.dataset.die).toBe('d20');
    });

    it('marks the active die button as pressed', async () => {
        render(<DiceRoller />);
        const btn = screen.getByRole('button', { name: 'Roll a d8' });
        fireEvent.click(btn);
        await screen.findByTestId('dice-stage');
        expect(btn.getAttribute('aria-pressed')).toBe('true');
    });

    it('swaps the die when another type is clicked', async () => {
        render(<DiceRoller />);
        fireEvent.click(screen.getByRole('button', { name: 'Roll a d6' }));
        await screen.findByTestId('dice-stage');
        fireEvent.click(screen.getByRole('button', { name: 'Roll a d12' }));
        const stage = await screen.findByTestId('dice-stage');
        expect(stage.dataset.die).toBe('d12');
    });

    it('dismisses the die from the stage', async () => {
        render(<DiceRoller />);
        fireEvent.click(screen.getByRole('button', { name: 'Roll a d4' }));
        await screen.findByTestId('dice-stage');
        fireEvent.click(screen.getByTestId('stage-dismiss'));
        expect(screen.queryByTestId('dice-stage')).toBeNull();
    });
});