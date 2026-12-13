// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import RangeEffects from './RangeEffects';

describe('RangeEffects', () => {
    it.each([
        ['null', null],
        ['undefined', undefined],
        ['an empty block', {}],
        ['a non-object value', 'crossbow'],
    ])('renders nothing for %s', (_name, rangeEffects) => {
        const { container } = render(<RangeEffects rangeEffects={rangeEffects} />);
        expect(container.firstChild).toBeNull();
    });

    it.each([
        [{ ignoresMeleeDisadvantage: true }, 'Ignores disadvantage on ranged attack rolls in melee'],
        [{ ignoresLongRangeDisadvantage: true }, 'Ignores the long range disadvantage on attack rolls'],
        [{ appliesToWeaponType: 'crossbow' }, 'Applies to: Crossbow'],
        [{ appliesToAttackType: 'spell' }, 'Applies to: spell attacks'],
        [{ appliesToAttackType: 'weapon' }, 'Applies to: Weapon'],
        [{ spellRangeBonus: 60 }, 'Spell range +60 ft.'],
        [{ spellRangeBonus: 0 }, 'Spell range +0 ft.'],
    ])('renders a bullet for %j', (rangeEffects, expectedText) => {
        const { container } = render(<RangeEffects rangeEffects={rangeEffects} />);
        expect(container.textContent).toContain(expectedText);
    });

    it('renders only the true flags', () => {
        const { container } = render(
            <RangeEffects rangeEffects={{ ignoresMeleeDisadvantage: false, ignoresLongRangeDisadvantage: true }} />
        );
        const items = container.querySelectorAll('li');
        expect(items).toHaveLength(1);
        expect(items[0].textContent).toContain('long range disadvantage');
    });
});