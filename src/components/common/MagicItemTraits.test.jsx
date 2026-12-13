// @maintained-by-ai 2026-12-12
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MagicItemTraits from './MagicItemTraits';

describe('MagicItemTraits', () => {
    it('renders nothing for a null magic item', () => {
        const { container } = render(<MagicItemTraits magicItem={null} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders an empty wrapper for an item with no trait blocks', () => {
        const { container } = render(<MagicItemTraits magicItem={{ name: 'Bead of Force' }} />);
        expect(container.firstChild).not.toBeNull();
        expect(container.textContent).toBe('');
    });

    it.each([
        ['lightProperties', { lightProperties: {} }],
        ['healingProperties', { healingProperties: {} }],
        ['temporaryHitPoints', { temporaryHitPoints: {} }],
        ['specialEffects', { specialEffects: [] }],
        ['range', { range: {} }],
    ])('renders nothing for an empty %s block', (_label, magicItem) => {
        const { container } = render(<MagicItemTraits magicItem={magicItem} />);
        expect(container.textContent).toBe('');
    });

    describe('light', () => {
        it('renders both radii and the light type', () => {
            render(
                <MagicItemTraits
                    magicItem={{
                        lightProperties: {
                            bright_light_radius: 10,
                            dim_light_radius: 20,
                            light_type: 'magical',
                        },
                    }}
                />
            );
            expect(screen.getByText('Light:')).toBeInTheDocument();
            expect(screen.getByText('10 ft. bright, 20 ft. dim')).toBeInTheDocument();
            expect(screen.getByText('(magical)')).toBeInTheDocument();
        });
    });

    describe('healing', () => {
        it('renders the dice with a label', () => {
            render(<MagicItemTraits magicItem={{ healingProperties: { hit_points_regained: '1d10' } }} />);
            expect(screen.getByText('Healing:')).toBeInTheDocument();
            expect(screen.getByText('1d10 HP')).toBeInTheDocument();
        });
    });

    describe('temporary hit points', () => {
        it('renders amount and duration', () => {
            render(
                <MagicItemTraits
                    magicItem={{ temporaryHitPoints: { amount: '5d6', duration: '1 hour' } }}
                />
            );
            expect(screen.getByText(/Temporary Hit Points:/)).toBeInTheDocument();
            expect(screen.getByText(/5d6 for 1 hour/)).toBeInTheDocument();
        });

        it('renders the amount alone when there is no duration', () => {
            const { container } = render(
                <MagicItemTraits magicItem={{ temporaryHitPoints: { amount: '2d6' } }} />
            );
            expect(screen.getByText('2d6')).toBeInTheDocument();
            expect(container.textContent).not.toMatch(/ for /);
        });
    });

    it('renders cooldown', () => {
        render(<MagicItemTraits magicItem={{ cooldown: '5 days' }} />);
        expect(screen.getByText(/Cooldown:/)).toBeInTheDocument();
        expect(screen.getByText('5 days')).toBeInTheDocument();
    });

    describe('special effects', () => {
        // Ring of Spell Turning
        it('renders a labelled list', () => {
            render(
                <MagicItemTraits
                    magicItem={{
                        specialEffects: [{ name: 'Spell Absorption', description: 'Can absorb spell energy.' }],
                    }}
                />
            );
            expect(screen.getByText('Special Effects:')).toBeInTheDocument();
            expect(screen.getByText('Spell Absorption:')).toBeInTheDocument();
            expect(screen.getByText(/Can absorb spell energy\./)).toBeInTheDocument();
        });
    });

    describe('ability checks', () => {
        // Hand of the Orb
        it('renders DC, ability and description', () => {
            render(
                <MagicItemTraits
                    magicItem={{
                        abilityChecks: [{ dc: 25, ability: 'Intelligence (Arcana)', description: 'Take control.' }],
                    }}
                />
            );
            expect(screen.getByText('Ability Checks:')).toBeInTheDocument();
            expect(screen.getByText(/DC 25 Intelligence \(Arcana\): Take control\./)).toBeInTheDocument();
        });
    });

    it('renders condition immunity', () => {
        render(
            <MagicItemTraits
                magicItem={{ conditionsImmunity: ['Paralyzed', 'Restrained'] }}
            />
        );
        expect(screen.getByText('Condition Immunities:')).toBeInTheDocument();
        expect(screen.getByText('Paralyzed, Restrained')).toBeInTheDocument();
    });

    it('renders disadvantage on', () => {
        render(
            <MagicItemTraits
                magicItem={{ disadvantageDisadvantage: { disadvantage_on: ['attack rolls'] } }}
            />
        );
        expect(screen.getByText('Disadvantage on:')).toBeInTheDocument();
        expect(screen.getByText('attack rolls')).toBeInTheDocument();
    });

    describe('speed', () => {
        it('suffixes a numeric speed with feet', () => {
            render(<MagicItemTraits magicItem={{ speed: { fly_speed: 50 } }} />);
            expect(screen.getByText('Speed:')).toBeInTheDocument();
            expect(screen.getByText('fly 50 ft.')).toBeInTheDocument();
        });

        // Bird Token carries prose, not a number. Appending " ft." would invent a unit.
        it('passes a prose speed through untouched', () => {
            render(
                <MagicItemTraits
                    magicItem={{ speed: { fly_speed: '16 mph (max 144 miles per day)' } }}
                />
            );
            expect(screen.getByText('fly 16 mph (max 144 miles per day)')).toBeInTheDocument();
            expect(screen.queryByText(/mph ft\./)).toBeNull();
        });

        it('renders several movement types in a fixed order, not data order', () => {
            render(
                <MagicItemTraits
                    magicItem={{ speed: { swim_speed: 60, base_speed: 30, climb_speed: 'your Speed' } }}
                />
            );
            expect(screen.getByText('base 30 ft., swim 60 ft., climb your Speed')).toBeInTheDocument();
        });
    });

    describe('range', () => {
        it('renders a bare numeric range', () => {
            render(<MagicItemTraits magicItem={{ range: { normal: 120 } }} />);
            expect(screen.getByText('Range:')).toBeInTheDocument();
            expect(screen.getByText('120 ft.')).toBeInTheDocument();
        });

        // Axe of the Dwarvish Lords: { melee_range: 5, ranged_range: { normal: 20, long: 60 } }
        it('renders a normal/long pair as one line', () => {
            render(
                <MagicItemTraits
                    magicItem={{ range: { melee_range: 5, ranged_range: { normal: 20, long: 60 } } }}
                />
            );
            expect(screen.getByText('Melee Range:')).toBeInTheDocument();
            expect(screen.getByText('20/60 ft.')).toBeInTheDocument();
        });

        it('title-cases an area-of-effect shape', () => {
            render(
                <MagicItemTraits
                    magicItem={{
                        range: { area_of_effect: { shape: 'sphere', size: '10-foot radius' } },
                    }}
                />
            );
            expect(screen.getByText('Area of Effect:')).toBeInTheDocument();
            expect(screen.getByText('Sphere 10-foot radius')).toBeInTheDocument();
        });
    });
});