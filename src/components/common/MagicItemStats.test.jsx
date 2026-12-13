// @maintained-by-ai 2026-12-12
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import MagicItemStats from './MagicItemStats';

// StatLine puts an &nbsp; between each label and its value; normalise so assertions read naturally.
const textOf = (container) => container.textContent.replace(/\u00a0/g, ' ');

describe('MagicItemStats', () => {
    it.each([
        ['null', null],
        ['an item with no stats', { name: 'Bead of Force' }],
        ['an empty exhaustion block', { exhaustion: {} }],
    ])('renders no stat text for %s', (_label, magicItem) => {
        const { container } = render(<MagicItemStats magicItem={magicItem} />);
        expect(container.textContent).toBe('');
    });

    it('renders labeled armor class, hit point, darkvision, alignment and language lines', () => {
        const { container } = render(
            <MagicItemStats
                magicItem={{
                    armorClass: 20,
                    hitPoints: 200,
                    darkvision: 60,
                    alignment: 'Neutral Evil',
                    itemLanguages: ['Dwarvish'],
                }}
            />
        );
        const text = textOf(container);
        expect(text).toContain('Armor Class: 20');
        expect(text).toContain('Hit Points: 200');
        expect(text).toContain('Darkvision: 60 ft.');
        expect(text).toContain('Alignment: Neutral Evil');
        expect(text).toContain('Languages: Dwarvish');
    });

    it('passes prose hit-point and darkvision values through verbatim', () => {
        // Berserker Axe's hit_points is prose; a numeric darkvision would have been suffixed "ft.".
        const { container } = render(
            <MagicItemStats
                magicItem={{ hitPoints: 'increases by 1 per level', darkvision: 'see the invisible' }}
            />
        );
        const text = textOf(container);
        expect(text).toContain('Hit Points: increases by 1 per level');
        expect(text).toContain('Darkvision: see the invisible');
    });

    it.each([
        // Sword of Sharpness carries levels only; Ring of X-Ray Vision carries a condition too.
        [{ levels: 1 }, 'Exhaustion: 1 level'],
        [{ levels: 2 }, 'Exhaustion: 2 levels'],
        [
            { levels: 1, condition: 'DC 15 Constitution saving throw' },
            'Exhaustion: 1 level — DC 15 Constitution saving throw',
        ],
        [{ condition: 'rolled twice' }, 'Exhaustion: rolled twice'],
    ])('renders exhaustion %j as "%s"', (exhaustion, expected) => {
        const { container } = render(<MagicItemStats magicItem={{ exhaustion }} />);
        expect(textOf(container)).toContain(expected);
    });

    it('does not render a zero hit point total as nothing', () => {
        // 0 is a real value for a destroyed construct; a falsy check would hide it.
        const { container } = render(<MagicItemStats magicItem={{ hitPoints: 0 }} />);
        expect(textOf(container)).toContain('Hit Points: 0');
    });
});