import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DiceRoller from './DiceRoller';

// The real stage needs WebGL; the bar only cares that a stage appears with the
// right die and that dismissal clears it. soundAudio is echoed as a data
// attribute so the tests can lock the audio wiring without a real DiceAudio.
vi.mock('./DiceStage', () => ({
    default: ({ dieType, onDismiss, soundAudio }) => (
        <div data-testid="dice-stage" data-die={dieType} data-has-audio={String(Boolean(soundAudio))}>
            <button type="button" data-testid="stage-dismiss" onClick={onDismiss}>dismiss</button>
        </div>
    ),
}));

describe('DiceRoller', () => {
    // The sound toggle persists to localStorage; clear it so a saved preference
    // from one test never leaks into the next.
    beforeEach(() => {
        localStorage.clear();
    });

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

    it('hands the audio instance to the stage', async () => {
        render(<DiceRoller />);
        fireEvent.click(screen.getByRole('button', { name: 'Roll a d6' }));
        const stage = await screen.findByTestId('dice-stage');
        expect(stage.dataset.hasAudio).toBe('true');
    });

    describe('sound toggle', () => {
        it('renders on by default', () => {
            render(<DiceRoller />);
            const btn = screen.getByRole('button', { name: 'Dice sounds' });
            expect(btn.getAttribute('aria-pressed')).toBe('true');
        });

        it('starts off when the saved preference is off', () => {
            localStorage.setItem('diceSoundEnabled', 'false');
            render(<DiceRoller />);
            expect(screen.getByRole('button', { name: 'Dice sounds' })
                .getAttribute('aria-pressed')).toBe('false');
        });

        it('toggles the preference and persists it both ways', () => {
            render(<DiceRoller />);
            const btn = screen.getByRole('button', { name: 'Dice sounds' });

            fireEvent.click(btn);
            expect(btn.getAttribute('aria-pressed')).toBe('false');
            expect(JSON.parse(localStorage.getItem('diceSoundEnabled'))).toBe(false);

            fireEvent.click(btn);
            expect(btn.getAttribute('aria-pressed')).toBe('true');
            expect(JSON.parse(localStorage.getItem('diceSoundEnabled'))).toBe(true);
        });
    });
});