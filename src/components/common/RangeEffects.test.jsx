import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import RangeEffects from './RangeEffects';

describe('RangeEffects', () => {
    it('returns null when there is no rangeEffects block', () => {
        const { container } = render(<RangeEffects rangeEffects={null} />);
        expect(container.firstChild).toBeNull();
    });

    it('returns null for an empty block', () => {
        const { container } = render(<RangeEffects rangeEffects={{}} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders the melee-disadvantage flag (Crossbow Expert, 5e)', () => {
        const { container } = render(
            <RangeEffects rangeEffects={{ ignoresMeleeDisadvantage: true, appliesToWeaponType: 'crossbow' }} />
        );
        expect(container.textContent).toContain('Ignores disadvantage');
        expect(container.textContent).toContain('Applies to: Crossbow');
    });

    it('renders the long-range flag (Sharpshooter)', () => {
        const { container } = render(
            <RangeEffects rangeEffects={{ ignoresLongRangeDisadvantage: true }} />
        );
        expect(container.textContent).toContain('long range disadvantage');
    });

    it('renders a spell attack scope as prose (Spell Sniper)', () => {
        const { container } = render(
            <RangeEffects rangeEffects={{ appliesToAttackType: 'spell' }} />
        );
        expect(container.textContent).toContain('Applies to: spell attacks');
    });

    it('renders the spell range bonus (2024 Spell Sniper)', () => {
        const { container } = render(
            <RangeEffects rangeEffects={{ spellRangeBonus: 60 }} />
        );
        expect(container.textContent).toContain('Spell range +60 ft.');
    });

    it('does not treat a zero range bonus as absent', () => {
        const { container } = render(<RangeEffects rangeEffects={{ spellRangeBonus: 0 }} />);
        expect(container.textContent).toContain('Spell range +0 ft.');
    });

    it('renders every flag at once', () => {
        const { container } = render(
            <RangeEffects rangeEffects={{
                ignoresMeleeDisadvantage: true,
                ignoresLongRangeDisadvantage: true,
                appliesToAttackType: 'spell',
                spellRangeBonus: 60,
            }} />
        );
        expect(container.querySelectorAll('li')).toHaveLength(4);
    });

    it('ignores a false flag', () => {
        const { container } = render(
            <RangeEffects rangeEffects={{ ignoresMeleeDisadvantage: false, ignoresLongRangeDisadvantage: true }} />
        );
        expect(container.querySelectorAll('li')).toHaveLength(1);
    });
});