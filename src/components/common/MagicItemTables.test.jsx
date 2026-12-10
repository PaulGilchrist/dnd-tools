import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MagicItemTables from './MagicItemTables';

describe('MagicItemTables', () => {
    it('renders nothing without table effects or scroll details', () => {
        const { container } = render(<MagicItemTables magicItem={{ name: 'Nothing' }} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders nothing for null', () => {
        const { container } = render(<MagicItemTables magicItem={null} />);
        expect(container.firstChild).toBeNull();
    });

    describe('simple roll tables', () => {
        // Ammunition of Slaying: { roll_range, effect }
        const item = {
            name: 'Ammunition of Slaying',
            tableEffects: [
                { roll_range: '01-10', effect: 'Aberrations' },
                { roll_range: '11-15', effect: 'Beasts' },
            ],
        };

        it('renders a row per roll range', () => {
            render(<MagicItemTables magicItem={item} />);
            expect(screen.getByText('Aberrations')).toBeInTheDocument();
            expect(screen.getByText('Beasts')).toBeInTheDocument();
        });

        it('labels the d100 column', () => {
            render(<MagicItemTables magicItem={item} />);
            expect(screen.getByText('d100')).toBeInTheDocument();
            expect(screen.getByText('Effect')).toBeInTheDocument();
        });

        it('shows the roll ranges', () => {
            render(<MagicItemTables magicItem={item} />);
            expect(screen.getByText('01-10')).toBeInTheDocument();
            expect(screen.getByText('11-15')).toBeInTheDocument();
        });

        it('labels the table', () => {
            render(<MagicItemTables magicItem={item} />);
            expect(screen.getByText('Roll Table')).toBeInTheDocument();
        });
    });

    describe('rich spell-level tables', () => {
        // Enspelled Weapon: { spell_level, rarity, save_dc, attack_bonus } — no roll_range.
        const item = {
            name: 'Enspelled Weapon',
            tableEffects: [
                { spell_level: 'Cantrip', rarity: 'Uncommon', save_dc: 13, attack_bonus: 5 },
                { spell_level: '1', rarity: 'Rare', save_dc: 15, attack_bonus: 7 },
            ],
        };

        it('renders the spell-level columns, not the roll-range ones', () => {
            render(<MagicItemTables magicItem={item} />);
            expect(screen.getByText('Spell Level')).toBeInTheDocument();
            expect(screen.getByText('Save DC')).toBeInTheDocument();
            expect(screen.getByText('Attack Bonus')).toBeInTheDocument();
            expect(screen.queryByText('d100')).toBeNull();
        });

        it('labels the table by its spell levels', () => {
            render(<MagicItemTables magicItem={item} />);
            expect(screen.getByText('Spell Levels')).toBeInTheDocument();
            expect(screen.getByText('Rare')).toBeInTheDocument();
        });
    });

    describe('spell_scroll_details', () => {
        const item = {
            name: 'Scroll of Protection',
            spellScrollDetails: {
                save_dc_by_level: { cantrip: 13, 1: 13, 2: 15 },
                attack_bonus_by_level: { 1: 5, 2: 7 },
            },
        };

        it('merges the two level maps into one table', () => {
            render(<MagicItemTables magicItem={item} />);
            expect(screen.getByText('Scroll by Level')).toBeInTheDocument();
            expect(screen.getByText('Save DC')).toBeInTheDocument();
            expect(screen.getByText('Attack Bonus')).toBeInTheDocument();
        });

        it('orders cantrip first, then ascending by level', () => {
            const { container } = render(<MagicItemTables magicItem={item} />);
            // The first row is the header; the rest are levels in display order.
            const levels = [...container.querySelectorAll('tbody tr')].map(
                (row) => row.cells[0].textContent
            );
            expect(levels).toEqual(['cantrip', '1', '2']);
        });

        it('renders a level that carries only one of the two values', () => {
            render(<MagicItemTables magicItem={item} />);
            // The cantrip has a save DC but no attack bonus, so its second cell is empty.
            const cantripRow = screen.getByText('cantrip').closest('tr');
            expect(cantripRow.cells[1].textContent).toBe('13');
            expect(cantripRow.cells[2].textContent).toBe('');
        });
    });

    it('ignores a non-array tableEffects', () => {
        const { container } = render(<MagicItemTables magicItem={{ tableEffects: 'oops' }} />);
        expect(container.firstChild).toBeNull();
    });
});