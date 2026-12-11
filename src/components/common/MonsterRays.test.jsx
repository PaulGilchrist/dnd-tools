import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MonsterRays from './MonsterRays';

// The real Beholder Charm Ray shape, trimmed. The ray data carries each fact twice on purpose —
// structured fields AND the precomposed save_effect (verbatim from monsters.json) — so the
// renderer suppresses a synthesized clause only when save_effect does not already state it.
const CHARM_RAY = {
    key: 'charm',
    name: 'Charm Ray',
    save_ability: 'Wisdom',
    damage_dice: '3d8',
    damage_type: 'Psychic',
    dc_success: 'half',
    conditions: ['charmed'],
    clock_rounds: 600,
    duration_note: 'for 1 hour or until it takes damage',
    save_effect: '13 (3d8) Psychic damage, and the target has the Charmed condition for 1 hour or until it takes damage. Success: Half damage only.',
};

// The real Elemental Cataclysm ray whose save_effect states NEITHER the damage NOR the condition
// its structured fields carry — every synthesized clause must survive alongside it.
const FREEZING_WAVES = {
    key: 'freezing_waves',
    name: 'Freezing Waves',
    save_ability: 'Strength',
    damage_dice: '5d8',
    damage_type: 'Bludgeoning',
    damage_dice_secondary: '5d8',
    damage_type_secondary: 'Cold',
    dc_success: 'half',
    conditions: ['prone'],
    save_effect: 'Success: Half damage only. Failure or Success: the target\'s Speed is 0 until the end of its next turn.',
};

// The real Death Ray shape: save_effect states the damage and the Success fact, while
// zero_hp_clause and duration_note must render verbatim regardless.
const DEATH_RAY = {
    key: 'death',
    name: 'Death Ray',
    save_ability: 'Dexterity',
    damage_dice: '10d10',
    damage_type: 'Necrotic',
    dc_success: 'half',
    zero_hp_clause: 'dies',
    duration_note: 'The target dies if the ray reduces it to 0 Hit Points.',
    save_effect: '55 (10d10) Necrotic damage. Success: Half damage. Failure or Success: The target dies if the ray reduces it to 0 Hit Points.',
};

// A ray WITHOUT save_effect (the Clinging Flames / Raging Storm / Swallowing Earth shape) —
// every synthesized clause renders unconditionally.
const NO_SAVE_EFFECT_RAY = {
    key: 'scorching',
    name: 'Scorching Ray',
    save_ability: 'Dexterity',
    damage_dice: '13d6',
    damage_type: 'Fire',
    dc_success: 'half',
    conditions: ['poisoned'],
};

// Reads the rendered clause spans, separators included.
const clauseSpans = (container) => Array.from(
    container.querySelectorAll('.monster-ray-clauses span'),
    (span) => span.textContent,
);

describe('MonsterRays', () => {
    it('returns null for an empty or missing list', () => {
        const { container } = render(<MonsterRays rays={[]} />);
        expect(container.firstChild).toBeNull();

        const { container: c2 } = render(<MonsterRays rays={null} />);
        expect(c2.firstChild).toBeNull();
    });

    it('renders a heading and one row per ray', () => {
        render(<MonsterRays rays={[CHARM_RAY]} />);
        expect(screen.getByText('Eye Rays:')).toBeInTheDocument();
        expect(screen.getByText('Charm Ray')).toBeInTheDocument();
    });

    it('suppresses synthesized clauses save_effect already states', () => {
        const { container } = render(<MonsterRays rays={[CHARM_RAY]} />);
        const text = container.textContent;

        // save_effect renders verbatim, exactly once.
        expect(text).toContain(CHARM_RAY.save_effect);
        expect(text.split(CHARM_RAY.save_effect).length - 1).toBe(1);

        // The synthesized damage clause lowercases the type ("13 (3d8) psychic damage") while
        // save_effect prints "13 (3d8) Psychic damage" — its absence proves the containment
        // test is case-insensitive (a case-sensitive one would leave the duplicate on the page).
        expect(text).not.toContain('13 (3d8) psychic damage');
        // The Success and conditions clauses are covered by save_effect too (the trailing
        // "; " is the clause separator — save_effect's own text never carries one).
        expect(text).not.toContain('Success: Half;');
        expect(text).not.toContain('the target has the Charmed condition;');

        // save_effect never names the ability, so the save-throw clause survives.
        expect(text).toContain('Wisdom saving throw');

        // Exact clause list: save_ability + verbatim save_effect + verbatim duration_note.
        expect(clauseSpans(container)).toEqual([
            'Wisdom saving throw; ',
            `${CHARM_RAY.save_effect}; `,
            'for 1 hour or until it takes damage',
        ]);
    });

    it('keeps clauses save_effect does not state (Freezing Waves)', () => {
        const { container } = render(<MonsterRays rays={[FREEZING_WAVES]} />);
        const text = container.textContent;

        expect(text).toContain('Strength saving throw');
        expect(text).toContain('22 (5d8) bludgeoning damage');
        expect(text).toContain('and 22 (5d8) cold damage');
        expect(text).toContain('the target has the Prone condition');
        expect(text).toContain(FREEZING_WAVES.save_effect);
        // The one fact save_effect DOES state is still suppressed.
        expect(text).not.toContain('Success: Half;');
    });

    it('renders zero_hp_clause and duration_note verbatim alongside save_effect', () => {
        const { container } = render(<MonsterRays rays={[DEATH_RAY]} />);

        // Damage + Success are suppressed (save_effect states them); "dies" and the duration
        // note render verbatim even though save_effect restates both facts.
        expect(clauseSpans(container)).toEqual([
            'Dexterity saving throw; ',
            `${DEATH_RAY.save_effect}; `,
            'The target dies if the ray reduces it to 0 Hit Points.; ',
            'dies',
        ]);
    });

    it('renders every clause when the ray has no save_effect', () => {
        const { container } = render(<MonsterRays rays={[NO_SAVE_EFFECT_RAY]} />);
        const text = container.textContent;

        expect(text).toContain('Dexterity saving throw');
        expect(text).toContain('45 (13d6) fire damage');
        expect(text).toContain('Success: Half');
        expect(text).toContain('the target has the Poisoned condition');
    });

    it('keeps the engine-internal sub-keys reachable (Q2 decision)', () => {
        const { container } = render(<MonsterRays rays={[CHARM_RAY]} />);
        // clock_rounds is engine-internal but must not be silently dropped.
        expect(container.textContent).toContain('600');
    });

    it('falls back to the key when a ray has no name', () => {
        const { container } = render(<MonsterRays rays={[{ key: 'petrification', damage_dice: '6d8' }]} />);
        expect(container.textContent).toContain('Petrification');
    });

    it('renders every ray of the Beholder set', () => {
        const rays = Array.from({ length: 10 }, (_, i) => ({ key: `ray${i}`, name: `Ray ${i}`, damage_dice: '1d6' }));
        const { container } = render(<MonsterRays rays={rays} />);
        expect(container.querySelectorAll('.monster-ray')).toHaveLength(10);
    });
});