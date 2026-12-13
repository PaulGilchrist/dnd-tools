// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MonsterRegionalEffects from './MonsterRegionalEffects';

const FULL_EFFECTS = {
    summary: 'The air is thick with magic',
    effects: ['Creatures feel uneasy', 'Magic items glow', 'Plants wither nearby'],
    usage: 'These effects occur in a 1-mile radius',
};

describe('MonsterRegionalEffects', () => {
    it.each([
        ['no monster', null],
        ['monster without regional effects', {}],
        ['empty regional effects object', { regionalEffects: {} }],
        [
            'regional effects with no summary, effects or usage',
            { regionalEffects: { summary: null, effects: [], usage: null } },
        ],
    ])('renders nothing when there is %s', (_label, monster) => {
        const { container } = render(<MonsterRegionalEffects monster={monster} />);
        expect(container).toBeEmptyDOMElement();
    });

    it('renders header, summary, every effect and usage', () => {
        render(<MonsterRegionalEffects monster={{ regionalEffects: FULL_EFFECTS }} />);

        expect(screen.getByText('Regional Effects')).toBeInTheDocument();
        expect(screen.getByText(FULL_EFFECTS.summary)).toBeInTheDocument();
        FULL_EFFECTS.effects.forEach((effect) => {
            expect(screen.getByText(effect)).toBeInTheDocument();
        });
        expect(screen.getByText(FULL_EFFECTS.usage)).toBeInTheDocument();
    });

    it.each([
        ['summary', { ...FULL_EFFECTS, summary: null }, FULL_EFFECTS.summary],
        ['usage', { ...FULL_EFFECTS, usage: null }, FULL_EFFECTS.usage],
    ])('omits %s but still renders the header and remaining content', (_label, regionalEffects, omitted) => {
        render(<MonsterRegionalEffects monster={{ regionalEffects }} />);

        expect(screen.getByText('Regional Effects')).toBeInTheDocument();
        expect(screen.queryByText(omitted)).not.toBeInTheDocument();
        expect(screen.getByText(FULL_EFFECTS.effects[0])).toBeInTheDocument();
    });

    it('omits the effects list when effects is empty', () => {
        render(<MonsterRegionalEffects monster={{ regionalEffects: { ...FULL_EFFECTS, effects: [] } }} />);

        expect(screen.getByText('Regional Effects')).toBeInTheDocument();
        expect(screen.getByText(FULL_EFFECTS.summary)).toBeInTheDocument();
        expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
    });
});