// @maintained-by-ai 2026-12-12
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

    it('shows the clicked die on the stage, wired to the audio instance', async () => {
        render(<DiceRoller />);
        // Nothing is on screen until the first roll.
        expect(screen.queryByTestId('dice-stage')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Roll a d20' }));
        const stage = await screen.findByTestId('dice-stage');
        expect(stage.dataset.die).toBe('d20');
        // The stage receives the app-lifetime DiceAudio so rolls make sound.
        expect(stage.dataset.hasAudio).toBe('true');
    });

    it('swaps the die on the stage and moves the pressed state', async () => {
        render(<DiceRoller />);
        const d6 = screen.getByRole('button', { name: 'Roll a d6' });
        fireEvent.click(d6);
        let stage = await screen.findByTestId('dice-stage');
        expect(stage.dataset.die).toBe('d6');
        expect(d6.getAttribute('aria-pressed')).toBe('true');

        const d12 = screen.getByRole('button', { name: 'Roll a d12' });
        fireEvent.click(d12);
        stage = await screen.findByTestId('dice-stage');
        expect(stage.dataset.die).toBe('d12');
        expect(d12.getAttribute('aria-pressed')).toBe('true');
        expect(d6.getAttribute('aria-pressed')).toBe('false');
    });

    it('dismisses the die from the stage', async () => {
        render(<DiceRoller />);
        fireEvent.click(screen.getByRole('button', { name: 'Roll a d4' }));
        await screen.findByTestId('dice-stage');
        fireEvent.click(screen.getByTestId('stage-dismiss'));
        expect(screen.queryByTestId('dice-stage')).toBeNull();
    });

    describe('sound toggle', () => {
        it.each([
            ['no saved preference', null, 'true'],
            ['a saved off preference', 'false', 'false'],
        ])('starts %s → aria-pressed "%s"', (_label, saved, pressed) => {
            if (saved !== null) {
                localStorage.setItem('diceSoundEnabled', saved);
            }
            render(<DiceRoller />);
            expect(screen.getByRole('button', { name: 'Dice sounds' })
                .getAttribute('aria-pressed')).toBe(pressed);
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
