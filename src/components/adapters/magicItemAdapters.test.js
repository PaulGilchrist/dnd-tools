import { describe, it, expect, vi, beforeEach } from 'vitest';
import { normalizeMagicItem } from './magicItemAdapters';

vi.mock('../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html }))
}));

describe('magicItemAdapters', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('normalizeMagicItem', () => {
        it('returns null when given null', () => {
            expect(normalizeMagicItem(null)).toBeNull();
        });

        it('returns null when given undefined', () => {
            expect(normalizeMagicItem(undefined)).toBeNull();
        });

        it('returns null when given 0', () => {
            expect(normalizeMagicItem(0)).toBeNull();
        });

        it('returns null when given empty string', () => {
            expect(normalizeMagicItem('')).toBeNull();
        });

        it('normalizes minimal magic item data', () => {
            const item = {
                index: 'sword-of-fire',
                name: 'Sword of Fire'
            };
            const result = normalizeMagicItem(item);

            expect(result).not.toBeNull();
            expect(result.index).toBe('sword-of-fire');
            expect(result.name).toBe('Sword of Fire');
            expect(result.version).toBe('2024');
        });

        it('normalizes magic item with all 2024 fields', () => {
            const item = {
                index: 'sword-of-fire',
                name: 'Sword of Fire',
                type: 'weapon',
                rarity: 'uncommon',
                requiresAttunement: true,
                subtype: 'longsword',
                bookmarked: true,
                description: '<p>This weapon radiates heat.</p>',
                charge_system: { charges: 3, recharge: 'duty moon' },
                spell_casting: { dc: 13, bonus: 4 },
                damage: { bonus: '+1', type: 'fire' },
                saving_throws: ['Constitution DC 15'],
                bonuses: '+1 to attack and damage',
                advantage_disadvantage: 'advantage on Strength checks',
                conditions: ['cursed'],
                resistances: ['fire'],
                immunities: ['cold'],
                curse: '<p>The sword cannot be removed.</p>',
                sentience: { alignment: 'neutral evil', personality: 'cruel' },
                item_slot: 'weapon',
                usage_limit: '3/day',
                duration: '1 hour',
                action_types: ['action', 'bonus action'],
                properties: ['magic'],
                attunement_requirements: 'chaotic alignment'
            };
            const result = normalizeMagicItem(item);

            expect(result.version).toBe('2024');
            expect(result.chargeSystem).toEqual({ charges: 3, recharge: 'duty moon' });
            expect(result.spellCasting).toEqual({ dc: 13, bonus: 4 });
            expect(result.damage).toEqual({ bonus: '+1', type: 'fire' });
            expect(result.savingThrows).toEqual(['Constitution DC 15']);
            expect(result.bonuses).toBe('+1 to attack and damage');
            expect(result.advantageDisadvantage).toBe('advantage on Strength checks');
            expect(result.conditions).toEqual(['cursed']);
            expect(result.resistances).toEqual(['fire']);
            expect(result.immunities).toEqual(['cold']);
            expect(result.curse).toBe('<p>The sword cannot be removed.</p>');
            expect(result.sentience).toEqual({ alignment: 'neutral evil', personality: 'cruel' });
            expect(result.duration).toBe('1 hour');
            expect(result.actionTypes).toEqual(['action', 'bonus action']);
            expect(result.properties).toEqual(['magic']);
            expect(result.attunementRequirements).toBe('chaotic alignment');
        });

        it('defaults savingThrows to empty array when missing', () => {
            const item = { index: 'test', name: 'Test' };
            const result = normalizeMagicItem(item);
            expect(result.savingThrows).toEqual([]);
        });

        it('defaults conditions to empty array when missing', () => {
            const item = { index: 'test', name: 'Test' };
            const result = normalizeMagicItem(item);
            expect(result.conditions).toEqual([]);
        });

        it('defaults resistances to empty array when missing', () => {
            const item = { index: 'test', name: 'Test' };
            const result = normalizeMagicItem(item);
            expect(result.resistances).toEqual([]);
        });

        it('defaults immunities to empty array when missing', () => {
            const item = { index: 'test', name: 'Test' };
            const result = normalizeMagicItem(item);
            expect(result.immunities).toEqual([]);
        });

        it('defaults actionTypes to empty array when missing', () => {
            const item = { index: 'test', name: 'Test' };
            const result = normalizeMagicItem(item);
            expect(result.actionTypes).toEqual([]);
        });

        it('defaults properties to empty array when missing', () => {
            const item = { index: 'test', name: 'Test' };
            const result = normalizeMagicItem(item);
            expect(result.properties).toEqual([]);
        });

        it('handles magic item with empty arrays for array fields', () => {
            const item = {
                index: 'test',
                name: 'Test',
                saving_throws: [],
                conditions: [],
                resistances: [],
                immunities: [],
                action_types: [],
                properties: []
            };
            const result = normalizeMagicItem(item);

            expect(result.savingThrows).toEqual([]);
            expect(result.conditions).toEqual([]);
            expect(result.resistances).toEqual([]);
            expect(result.immunities).toEqual([]);
            expect(result.actionTypes).toEqual([]);
            expect(result.properties).toEqual([]);
        });

        it('handles missing optional fields gracefully', () => {
            const item = { name: 'Test Item' };
            const result = normalizeMagicItem(item);

            expect(result.index).toBeUndefined();
            expect(result.type).toBeUndefined();
            expect(result.rarity).toBeUndefined();
            expect(result.requiresAttunement).toBeUndefined();
            expect(result.subtype).toBeUndefined();
            expect(result.bookmarked).toBeUndefined();
            expect(result.description).toBeUndefined();
            expect(result.chargeSystem).toBeUndefined();
            expect(result.spellCasting).toBeUndefined();
            expect(result.damage).toBeUndefined();
            expect(result.bonuses).toBeUndefined();
            expect(result.advantageDisadvantage).toBeUndefined();
            expect(result.curse).toBeUndefined();
            expect(result.sentience).toBeUndefined();
            expect(result.duration).toBeUndefined();
            expect(result.attunementRequirements).toBeUndefined();
        });

        it('preserves provided non-array fields', () => {
            const item = {
                index: 'amulet',
                name: 'Amulet of Health',
                rarity: 'uncommon',
                requiresAttunement: true,
                description: '<p>You have 20 Constitution.</p>'
            };
            const result = normalizeMagicItem(item);

            expect(result.index).toBe('amulet');
            expect(result.name).toBe('Amulet of Health');
            expect(result.rarity).toBe('uncommon');
            expect(result.requiresAttunement).toBe(true);
            expect(result.description).toBe('<p>You have 20 Constitution.</p>');
            expect(result.version).toBe('2024');
        });
    });
});

describe('normalizeMagicItem — plan 06 fields', () => {
    // `item_slot` and `usage_limit` were read by the old adapter but exist on 0 of 416 items, so
    // ItemSlot / UsageLimit were dead renderers. They are gone now.
    it('does not carry the phantom item_slot / usage_limit keys', () => {
        const result = normalizeMagicItem({ index: 'x', name: 'X', item_slot: 'weapon', usage_limit: '3/day' });
        expect(result.itemSlot).toBeUndefined();
        expect(result.usageLimit).toBeUndefined();
    });

    it('carries the structured blocks the old adapter dropped', () => {
        const result = normalizeMagicItem({
            index: 'deck-of-many-things',
            name: 'Deck of Many Things',
            table_effects: [{ roll_range: '01-10', effect: 'Aberrations' }],
            artifact_properties: {
                random_beneficial_properties: { minor_count: 2, major_count: 1 },
                destroy_conditions: 'Melt it down in the Earthheart Forge',
            },
            light_properties: { bright_light_radius: 10, dim_light_radius: 20 },
            healing_properties: { hit_points_regained: '1d10' },
            temporary_hit_points: { amount: '5d6', duration: '1 hour' },
            cooldown: '5 days',
            special_effects: [{ name: 'Spell Absorption', description: 'Can absorb spell energy.' }],
            ability_checks: [{ dc: 25, ability: 'Intelligence (Arcana)', description: 'Take control.' }],
            conditions_immunity: ['Paralyzed', 'Restrained'],
            disadvantage_disadvantage: { disadvantage_on: ['attack rolls'] },
            spell_scroll_details: { save_dc_by_level: { 1: 13 } },
            speed: { fly_speed: 50 },
            range: { melee_range: 5, ranged_range: { normal: 20, long: 60 } },
        });

        expect(result.tableEffects).toHaveLength(1);
        expect(result.artifactProperties.destroy_conditions).toContain('Earthheart Forge');
        expect(result.lightProperties.bright_light_radius).toBe(10);
        expect(result.healingProperties.hit_points_regained).toBe('1d10');
        expect(result.temporaryHitPoints.amount).toBe('5d6');
        expect(result.cooldown).toBe('5 days');
        expect(result.specialEffects[0].name).toBe('Spell Absorption');
        expect(result.abilityChecks[0].dc).toBe(25);
        expect(result.conditionsImmunity).toEqual(['Paralyzed', 'Restrained']);
        expect(result.disadvantageDisadvantage.disadvantage_on).toEqual(['attack rolls']);
        expect(result.spellScrollDetails.save_dc_by_level['1']).toBe(13);
        expect(result.speed.fly_speed).toBe(50);
        expect(result.range.ranged_range.long).toBe(60);
    });

    it('leaves the new blocks undefined when absent', () => {
        const result = normalizeMagicItem({ index: 'x', name: 'X' });
        expect(result.tableEffects).toBeUndefined();
        expect(result.artifactProperties).toBeUndefined();
        expect(result.speed).toBeUndefined();
        expect(result.range).toBeUndefined();
    });
});
