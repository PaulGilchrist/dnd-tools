// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import AbilityScoreBonuses from './AbilityScoreBonuses';

describe('AbilityScoreBonuses', () => {
    it.each([
        ['undefined', undefined],
        ['0', 0],
        ['negative', -1],
    ])('renders nothing when ability_score_bonuses is %s', (_label, value) => {
        const { container } = render(<AbilityScoreBonuses ability_score_bonuses={value} />);
        expect(container).toBeEmptyDOMElement();
    });

    it.each([[1], [2]])('renders the heading and the bonus value %i', (value) => {
        const { container } = render(<AbilityScoreBonuses ability_score_bonuses={value} />);
        expect(screen.getByText(/Ability Score Bonuses/)).toBeInTheDocument();
        expect(container.textContent).toBe(`Ability Score Bonuses:\u00a0${value}`);
    });
});