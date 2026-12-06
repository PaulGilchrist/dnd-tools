import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MagicItemStats from './MagicItemStats';

describe('MagicItemStats', () => {
    it('renders nothing when the item carries no stats', () => {
        const { container } = render(<MagicItemStats magicItem={{ name: 'Bead of Force' }} />);
        expect(container.textContent).toBe('');
    });

    it('renders nothing for null', () => {
        const { container } = render(<MagicItemStats magicItem={null} />);
        expect(container.firstChild).toBeNull();
    });

    // Apparatus of Kwalish
    it('renders armor class and hit points', () => {
        render(<MagicItemStats magicItem={{ armorClass: 20, hitPoints: 200 }} />);
        expect(screen.getByText('20')).toBeInTheDocument();
        expect(screen.getByText('200')).toBeInTheDocument();
    });

    // Berserker Axe: hit_points is prose, not a number.
    it('passes a prose hit-point value through', () => {
        render(<MagicItemStats magicItem={{ hitPoints: 'increases by 1 per level' }} />);
        expect(screen.getByText('increases by 1 per level')).toBeInTheDocument();
    });

    it('suffixes a numeric darkvision with feet', () => {
        render(<MagicItemStats magicItem={{ darkvision: 60 }} />);
        expect(screen.getByText('60 ft.')).toBeInTheDocument();
    });

    it('passes a prose darkvision through', () => {
        render(<MagicItemStats magicItem={{ darkvision: 'see the invisible' }} />);
        expect(screen.getByText('see the invisible')).toBeInTheDocument();
    });

    it('renders alignment and languages', () => {
        render(<MagicItemStats magicItem={{ alignment: 'Neutral Evil', itemLanguages: ['Dwarvish'] }} />);
        expect(screen.getByText('Neutral Evil')).toBeInTheDocument();
        expect(screen.getByText('Dwarvish')).toBeInTheDocument();
    });

    describe('exhaustion', () => {
        // Sword of Sharpness carries levels only; Ring of X-Ray Vision carries a condition too.
        it('singularises one level', () => {
            render(<MagicItemStats magicItem={{ exhaustion: { levels: 1 } }} />);
            expect(screen.getByText('1 level')).toBeInTheDocument();
        });

        it('pluralises more than one', () => {
            render(<MagicItemStats magicItem={{ exhaustion: { levels: 2 } }} />);
            expect(screen.getByText('2 levels')).toBeInTheDocument();
        });

        it('appends the condition', () => {
            render(
                <MagicItemStats
                    magicItem={{ exhaustion: { levels: 1, condition: 'DC 15 Constitution saving throw' } }}
                />
            );
            expect(screen.getByText('1 level — DC 15 Constitution saving throw')).toBeInTheDocument();
        });

        it('renders a condition with no level count', () => {
            render(<MagicItemStats magicItem={{ exhaustion: { condition: 'rolled twice' } }} />);
            expect(screen.getByText('rolled twice')).toBeInTheDocument();
        });

        it('renders nothing for an empty block', () => {
            const { container } = render(<MagicItemStats magicItem={{ exhaustion: {} }} />);
            expect(container.textContent).toBe('');
        });
    });

    it('does not render a zero hit point total as nothing', () => {
        // 0 is a real value for a destroyed construct; a falsy check would hide it.
        render(<MagicItemStats magicItem={{ hitPoints: 0 }} />);
        expect(screen.getByText('0')).toBeInTheDocument();
    });
});