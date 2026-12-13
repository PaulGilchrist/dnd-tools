// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { normalizeMagicItem } from './magicItemAdapters';

describe('normalizeMagicItem', () => {
    it('returns null for any falsy input', () => {
        [null, undefined, 0, ''].forEach((input) => {
            expect(normalizeMagicItem(input), String(input)).toBeNull();
        });
    });

    it('maps basic fields and pins the shared dataset version', () => {
        const result = normalizeMagicItem({
            index: 'amulet',
            name: 'Amulet of Health',
            type: 'wondrous item',
            rarity: 'uncommon',
            requiresAttunement: true,
            subtype: 'amulet',
            bookmarked: true,
            description: '<p>You have 20 Constitution.</p>'
        });

        expect(result.index).toBe('amulet');
        expect(result.name).toBe('Amulet of Health');
        expect(result.type).toBe('wondrous item');
        expect(result.rarity).toBe('uncommon');
        expect(result.requiresAttunement).toBe(true);
        expect(result.subtype).toBe('amulet');
        expect(result.bookmarked).toBe(true);
        expect(result.description).toBe('<p>You have 20 Constitution.</p>');
        // One shared dataset for both rule versions; the old 2024-only name was misleading.
        expect(result.version).toBe('2024');
    });

    it('renames the snake_case structured blocks to camelCase', () => {
        const result = normalizeMagicItem({
            index: 'sword-of-fire',
            name: 'Sword of Fire',
            charge_system: { charges: 3, recharge: 'duty moon' },
            spell_casting: { dc: 13, bonus: 4 },
            damage: { bonus: '+1', type: 'fire' },
            advantage_disadvantage: 'advantage on Strength checks',
            disadvantage_disadvantage: { disadvantage_on: ['attack rolls'] },
            sentience: { alignment: 'neutral evil', personality: 'cruel' },
            action_types: ['action', 'bonus action'],
            attunement_requirements: 'chaotic alignment'
        });

        expect(result.chargeSystem).toEqual({ charges: 3, recharge: 'duty moon' });
        expect(result.spellCasting).toEqual({ dc: 13, bonus: 4 });
        expect(result.damage).toEqual({ bonus: '+1', type: 'fire' });
        expect(result.advantageDisadvantage).toBe('advantage on Strength checks');
        expect(result.disadvantageDisadvantage).toEqual({ disadvantage_on: ['attack rolls'] });
        expect(result.sentience).toEqual({ alignment: 'neutral evil', personality: 'cruel' });
        expect(result.actionTypes).toEqual(['action', 'bonus action']);
        expect(result.attunementRequirements).toBe('chaotic alignment');
    });

    it('carries the creature-like stats a few items have, including the languages rename', () => {
        const result = normalizeMagicItem({
            index: 'apparatus-of-kwalish',
            name: 'Apparatus of Kwalish',
            armor_class: 20,
            hit_points: 200,
            darkvision: 60,
            alignment: 'unaligned',
            languages: 'understandsspeeches',
            exhaustion: ['exhaustion'],
            weight_capacity: 800
        });

        expect(result.armorClass).toBe(20);
        expect(result.hitPoints).toBe(200);
        expect(result.darkvision).toBe(60);
        expect(result.alignment).toBe('unaligned');
        expect(result.itemLanguages).toBe('understandsspeeches');
        expect(result.exhaustion).toEqual(['exhaustion']);
        expect(result.weightCapacity).toBe(800);
    });

    it('defaults the array fields to [] when missing and keeps them when present', () => {
        const bare = normalizeMagicItem({ index: 'x', name: 'X' });
        expect(bare.savingThrows).toEqual([]);
        expect(bare.conditions).toEqual([]);
        expect(bare.resistances).toEqual([]);
        expect(bare.immunities).toEqual([]);
        expect(bare.actionTypes).toEqual([]);
        expect(bare.properties).toEqual([]);

        const explicit = normalizeMagicItem({
            index: 'x',
            name: 'X',
            saving_throws: ['Constitution DC 15'],
            conditions: ['cursed'],
            resistances: ['fire'],
            immunities: ['cold'],
            action_types: ['action'],
            properties: ['magic']
        });
        expect(explicit.savingThrows).toEqual(['Constitution DC 15']);
        expect(explicit.conditions).toEqual(['cursed']);
        expect(explicit.resistances).toEqual(['fire']);
        expect(explicit.immunities).toEqual(['cold']);
        expect(explicit.actionTypes).toEqual(['action']);
        expect(explicit.properties).toEqual(['magic']);
    });

    it('leaves absent optional fields undefined — including the removed item_slot / usage_limit', () => {
        // `item_slot` and `usage_limit` were read by the old adapter but exist on 0 of 416 items,
        // so ItemSlot / UsageLimit in MagicItemSections were dead renderers. They are gone now.
        const result = normalizeMagicItem({
            index: 'x',
            name: 'X',
            item_slot: 'weapon',
            usage_limit: '3/day'
        });

        // Basic/structured fields the input did not provide stay undefined, not invented.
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
        expect(result.disadvantageDisadvantage).toBeUndefined();
        expect(result.conditionsImmunity).toBeUndefined();
        expect(result.curse).toBeUndefined();
        expect(result.sentience).toBeUndefined();
        expect(result.duration).toBeUndefined();
        expect(result.attunementRequirements).toBeUndefined();

        // Plan 06 blocks: absent input stays absent.
        expect(result.tableEffects).toBeUndefined();
        expect(result.artifactProperties).toBeUndefined();
        expect(result.lightProperties).toBeUndefined();
        expect(result.healingProperties).toBeUndefined();
        expect(result.temporaryHitPoints).toBeUndefined();
        expect(result.cooldown).toBeUndefined();
        expect(result.specialEffects).toBeUndefined();
        expect(result.abilityChecks).toBeUndefined();
        expect(result.spellScrollDetails).toBeUndefined();
        expect(result.speed).toBeUndefined();
        expect(result.range).toBeUndefined();

        // Phantom keys must not reappear.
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
                destroy_conditions: 'Melt it down in the Earthheart Forge'
            },
            light_properties: { bright_light_radius: 10, dim_light_radius: 20 },
            healing_properties: { hit_points_regained: '1d10' },
            temporary_hit_points: { amount: '5d6', duration: '1 hour' },
            cooldown: '5 days',
            special_effects: [{ name: 'Spell Absorption', description: 'Can absorb spell energy.' }],
            ability_checks: [{ dc: 25, ability: 'Intelligence (Arcana)', description: 'Take control.' }],
            conditions_immunity: ['Paralyzed', 'Restrained'],
            spell_scroll_details: { save_dc_by_level: { 1: 13 } },
            speed: { fly_speed: 50 },
            range: { melee_range: 5, ranged_range: { normal: 20, long: 60 } }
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
        expect(result.spellScrollDetails.save_dc_by_level['1']).toBe(13);
        expect(result.speed.fly_speed).toBe(50);
        expect(result.range.ranged_range.long).toBe(60);
    });
});