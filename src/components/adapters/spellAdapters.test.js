// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { normalizeSpell5e, normalizeSpell2024 } from './spellAdapters';

describe('spellAdapters', () => {
    describe('normalizeSpell5e', () => {
        it.each([null, undefined, 0, ''])('returns null for falsy input: %j', (input) => {
            expect(normalizeSpell5e(input)).toBeNull();
        });

        it('passes through identity fields and defaults everything else on minimal data', () => {
            const result = normalizeSpell5e({ index: 'fireball', name: 'Fireball' });

            expect(result.index).toBe('fireball');
            expect(result.name).toBe('Fireball');
            expect(result.version).toBe('5e');
            expect(result.classes).toEqual([]);
            expect(result.subclasses).toEqual([]);
            expect(result.description).toEqual([]);
            expect(result.statusEffects).toEqual([]);
            // Always a string, so a missing dc renders as '' rather than undefined.
            expect(result.savingThrow).toBe('');
        });

        it('normalizes spell with all fields', () => {
            const spell = {
                index: 'fireball',
                name: 'Fireball',
                level: 3,
                school: 'evocation',
                ritual: false,
                casting_time: '1 action',
                range: '150 feet',
                components: 'V, S, M',
                material: 'A tiny ball of bat guano and sulfur.',
                duration: 'Instantaneous',
                concentration: false,
                classes: ['Sorcerer', 'Wizard'],
                area_of_effect: { type: 'sphere', size: 20 },
                damage: { dc: 'constitution', dice: '8d6', type: 'fire' },
                known: false,
                prepared: true,
                description: ['<p>A bright flash erupts...</p>'],
                higher_level: '<p>2 additional d6 per slot level.</p>'
            };
            const result = normalizeSpell5e(spell);

            expect(result.level).toBe(3);
            expect(result.school).toBe('evocation');
            expect(result.ritual).toBe(false);
            expect(result.castingTime).toBe('1 action');
            expect(result.range).toBe('150 feet');
            expect(result.components).toBe('V, S, M');
            expect(result.material).toBe('A tiny ball of bat guano and sulfur.');
            expect(result.duration).toBe('Instantaneous');
            expect(result.concentration).toBe(false);
            expect(result.classes).toEqual(['Sorcerer', 'Wizard']);
            expect(result.areaOfEffect).toEqual({ type: 'sphere', size: 20 });
            expect(result.damage).toEqual({ dc: 'constitution', dice: '8d6', type: 'fire' });
            expect(result.known).toBe(false);
            expect(result.prepared).toBe(true);
            expect(result.description).toEqual(['<p>A bright flash erupts...</p>']);
            expect(result.higherLevel).toBe('<p>2 additional d6 per slot level.</p>');
        });

        // Bug A1: subclasses / dc / status_effects were hardcoded away, so 187 of 341 5e spells
        // showed no subclass list and 105 showed no saving throw.
        it('carries subclasses, dc and status_effects through (bug A1)', () => {
            const result = normalizeSpell5e({
                index: 'color-spray',
                name: 'Color Spray',
                subclasses: ['Divination', 'Necromancy'],
                dc: { dc_type: 'CON', dc_success: 'none', description: 'On fail, blinded.' },
                status_effects: ['blinded'],
            });

            expect(result.subclasses).toEqual(['Divination', 'Necromancy']);
            expect(result.dc).toEqual({ dc_type: 'CON', dc_success: 'none', description: 'On fail, blinded.' });
            expect(result.savingThrow).toBe('Constitution');
            expect(result.statusEffects).toEqual(['Blinded']);
        });

        // `beast-bond` uses the plural key; every other spell uses the singular.
        it('accepts the plural `materials` key', () => {
            const result = normalizeSpell5e({ index: 'beast-bond', name: 'Beast Bond', materials: 'A feather.' });
            expect(result.material).toBe('A feather.');
        });

        // The 5e convention is flag-only ("Up to 1 hour" + concentration: true), so a flag-set
        // duration without the prefix must pass through untouched — the component owns the prefix.
        it('leaves a flag-set duration without a prefix untouched', () => {
            const result = normalizeSpell5e({
                index: 'alter-self',
                name: 'Alter Self',
                concentration: true,
                duration: 'Up to 1 hour',
            });
            expect(result.duration).toBe('Up to 1 hour');
        });
    });

    describe('normalizeSpell2024', () => {
        it.each([null, undefined, 0, ''])('returns null for falsy input: %j', (input) => {
            expect(normalizeSpell2024(input)).toBeNull();
        });

        it('passes through identity fields and defaults everything else on minimal data', () => {
            const result = normalizeSpell2024({ index: 'fireball', name: 'Fireball' });

            expect(result.index).toBe('fireball');
            expect(result.name).toBe('Fireball');
            expect(result.version).toBe('2024');
            expect(result.components).toEqual([]);
            expect(result.classes).toEqual([]);
            expect(result.subclasses).toEqual([]);
            expect(result.statusEffects).toEqual([]);
            expect(result.description).toEqual([]);
            expect(result.higherLevel).toEqual([]);
            // Always a string, so a missing dc renders as '' rather than undefined.
            expect(result.savingThrow).toBe('');
        });

        it('normalizes spell with all 2024 fields', () => {
            const spell = {
                index: 'fireball',
                name: 'Fireball',
                level: 3,
                school: 'evocation',
                ritual: false,
                casting_time: '1 action',
                range: '150 feet',
                components: ['Verbal', 'Somatic', 'Material'],
                material: 'A tiny ball of bat guano and sulfur.',
                duration: 'Instantaneous',
                concentration: false,
                classes: ['Sorcerer', 'Wizard'],
                subclasses: ['Warlock'],
                area_of_effect: { type: 'sphere', size: 20 },
                damage: { dc: 'constitution', dice: '8d6', type: 'fire' },
                // Bug A2: the old adapter read `saving_throw`, present on 0 of 394 spells. The real
                // shape is `dc: { dc_type, dc_success }`.
                dc: { dc_type: 'CON', dc_success: 'half' },
                status_effects: ['blinded'],
                known: true,
                prepared: false,
                description: ['<p>A bright flash erupts...</p>'],
                higher_level: ['<p>2 additional d6 per slot level.</p>']
            };
            const result = normalizeSpell2024(spell);

            expect(result.level).toBe(3);
            expect(result.school).toBe('evocation');
            expect(result.ritual).toBe(false);
            expect(result.castingTime).toBe('1 action');
            expect(result.range).toBe('150 feet');
            expect(result.concentration).toBe(false);
            expect(result.components).toEqual(['Verbal', 'Somatic', 'Material']);
            expect(result.material).toBe('A tiny ball of bat guano and sulfur.');
            expect(result.duration).toBe('Instantaneous');
            expect(result.classes).toEqual(['Sorcerer', 'Wizard']);
            expect(result.subclasses).toEqual(['Warlock']);
            expect(result.areaOfEffect).toEqual({ type: 'sphere', size: 20 });
            expect(result.damage).toEqual({ dc: 'constitution', dice: '8d6', type: 'fire' });
            expect(result.dc).toEqual({ dc_type: 'CON', dc_success: 'half' });
            expect(result.savingThrow).toBe('Constitution');
            // Casing is normalised so the list reads consistently.
            expect(result.statusEffects).toEqual(['Blinded']);
            expect(result.known).toBe(true);
            expect(result.prepared).toBe(false);
            expect(result.description).toEqual(['<p>A bright flash erupts...</p>']);
            expect(result.higherLevel).toEqual(['<p>2 additional d6 per slot level.</p>']);
        });

        // 2024 spells carry concentration BOTH in the flag and as a prefix of the duration string
        // (164 of 394), which rendered "Concentration, Concentration, up to 1 hour" on the card.
        // The adapter now strips the data's prefix; SpellDetails prints the only "Concentration,".
        it('strips the leading "Concentration," prefix when the flag is set', () => {
            const result = normalizeSpell2024({
                index: 'alter-self',
                name: 'Alter Self',
                concentration: true,
                duration: 'Concentration, up to 1 hour',
            });
            expect(result.duration).toBe('up to 1 hour');
        });

        // One 2024 spell (protection-from-evil-and-good) omits the comma after the prefix.
        it('strips the prefix even when the comma is missing', () => {
            const result = normalizeSpell2024({
                index: 'protection-from-evil-and-good',
                name: 'Protection from Evil and Good',
                concentration: true,
                duration: 'Concentration up to 10 minutes',
            });
            expect(result.duration).toBe('up to 10 minutes');
        });

        // The strip is gated on the flag: with it unset the component prints no prefix, so a
        // duration that happens to start with "Concentration" keeps its text (no such spell
        // exists in either dataset today — the guard only matters if upstream data gains one).
        it('never strips the prefix when the concentration flag is not set', () => {
            const result = normalizeSpell2024({
                index: 'fireball',
                name: 'Fireball',
                concentration: false,
                duration: 'Concentration, 1 round',
            });
            expect(result.duration).toBe('Concentration, 1 round');
        });

        it('does not invent values for fields the spell omits', () => {
            const result = normalizeSpell2024({ name: 'Test Spell' });

            expect(result.index).toBeUndefined();
            expect(result.level).toBeUndefined();
            expect(result.school).toBeUndefined();
            expect(result.ritual).toBeUndefined();
            expect(result.material).toBeUndefined();
            expect(result.areaOfEffect).toBeUndefined();
            expect(result.damage).toBeUndefined();
            expect(result.known).toBeUndefined();
            expect(result.prepared).toBeUndefined();
        });
    });
});