// @maintained-by-ai 2026-12-12
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RaceTraits, RaceSubraces } from './RaceComponents2024';

// No htmlUtils mock: the real DOMPurify path is covered by utils/htmlUtils.test.js and the
// fixtures below use plain text that passes through unchanged — mocking only hid the boundary.
//
// Name-slug subrace ids and document-level id uniqueness (#hill-dwarf / #mountain-dwarf) are
// locked by Races.subraceDeepLink.test.jsx, which renders THIS component — not duplicated here.

describe('RaceSubraces', () => {
    it('returns null when the race has no subraces', () => {
        const { container } = render(<RaceSubraces race={{ name: 'Human' }} />);
        expect(container.firstChild).toBeNull();
    });

    it('derives the item id from the index field when one is present (name-slug fallback is locked in the deep-link suite)', () => {
        const { container } = render(
            <RaceSubraces race={{ name: 'Dwarf', subraces: [{ index: 'Custom Key', name: 'Whatever' }] }} />
        );
        expect(container.querySelector('.subrace-item').id).toBe('custom-key');
    });

    it('omits the id attribute for a subrace with neither index nor name', () => {
        const { container } = render(<RaceSubraces race={{ name: 'Dwarf', subraces: [{}] }} />);
        // The defensive `subrace-${idx}` key keeps React happy; the id is dropped.
        expect(container.querySelector('.subrace-item')).not.toHaveAttribute('id');
        expect(screen.getByText('Subrace 1')).toBeInTheDocument();
    });

    it('renders the 2024 subrace payload — description, hp-per-level, damage resistance, languages, traits — and suppresses a zero hp bonus', () => {
        render(
            <RaceSubraces race={{
                name: 'Dwarf',
                subraces: [
                    {
                        name: 'Hill Dwarf',
                        description: 'Stout and hardy.',
                        hit_point_bonus_per_level: 1,
                        damage_resistance: 'poison',
                        languages: ['Dwarvish', 'Common'],
                        traits: [{ name: 'Dwarven Toughness' }],
                    },
                    { name: 'Mountain Dwarf', hit_point_bonus_per_level: 0 },
                ],
            }} />
        );
        expect(screen.getByText('Stout and hardy.')).toBeInTheDocument();
        expect(screen.getByText('+1')).toBeInTheDocument();
        expect(screen.getByText('poison')).toBeInTheDocument();
        expect(screen.getByText('Dwarvish, Common')).toBeInTheDocument();
        expect(screen.getByText('Dwarven Toughness')).toBeInTheDocument();
        // The 0 bonus renders nothing — the line must not appear for the second subrace.
        expect(screen.queryByText('+0')).not.toBeInTheDocument();
    });
});

describe('RaceTraits', () => {
    it('renders nothing without traits, and each trait name + description with them', () => {
        const { container, rerender } = render(<RaceTraits race={{ name: 'Human' }} />);
        expect(container.firstChild).toBeNull();

        rerender(
            <RaceTraits race={{ name: 'Elf', traits: [{ name: 'Fey Ancestry', description: 'Advantage against charms.' }] }} />
        );
        expect(screen.getByText('Racial Traits')).toBeInTheDocument();
        expect(screen.getByText('Fey Ancestry')).toBeInTheDocument();
        expect(screen.getByText('Advantage against charms.')).toBeInTheDocument();
    });
});