import { describe, it, expect, vi, beforeEach } from 'vitest';
import { normalizeMonster2024 } from './monsterAdapters';

vi.mock('../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html }))
}));

vi.mock('../../utils/monsterUtils', () => ({
    getNameString: vi.fn((name) => name)
}));

describe('monsterAdapters', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('normalizeMonster2024', () => {
        it('returns null when given null', () => {
            expect(normalizeMonster2024(null)).toBeNull();
        });

        it('returns null when given undefined', () => {
            expect(normalizeMonster2024(undefined)).toBeNull();
        });

        it('returns null when given 0', () => {
            expect(normalizeMonster2024(0)).toBeNull();
        });

        it('normalizes minimal monster data', () => {
            const monster = {
                index: 'goblin',
                name: 'Goblin'
            };
            const result = normalizeMonster2024(monster);

            expect(result).not.toBeNull();
            expect(result.index).toBe('goblin');
            expect(result.name).toBe('Goblin');
            expect(result.version).toBe('2024');
        });

        it('normalizes monster with all fields', () => {
            const monster = {
                index: 'dragon',
                name: 'Red Dragon',
                size: 'Huge',
                type: 'dragon',
                subtype: 'good',
                alignment: 'chaotic evil',
                image: { url: 'https://example.com/dragon.png' },
                bookmarked: true,
                armor_class: 19,
                armor_class_details: 'AC 19 (natural armor)',
                hit_points: 600,
                hit_dice: '20d20 + 400',
                initiative_details: '+0',
                speed: { walk: '40 ft.' },
                ability_scores: { str: 30, dex: 10 },
                ability_score_modifiers: { str: 10, dex: 0 },
                saving_throws: { str: 10, dex: 0 },
                skills: { stealth: 5 },
                senses: { darkvision: '120 ft.' },
                languages: 'Common, Draconic',
                challenge_rating: 20,
                xp: 21000,
                legendary_resistance: 3,
                equipment: ['sword'],
                habitat: 'mountains',
                treasure: 'c',
                actions: [{ name: 'Bite', description: '<p>Attack.</p>' }],
                traits: [{ name: 'Fear', description: '<p>DC 18.</p>' }],
                reactions: [{ name: 'Counter', description: '<p>Reaction.</p>' }],
                legendary_actions: [{ name: 'Wing', description: '<p>Damage.</p>' }],
                regional_effects: [{ name: 'Wild Magic', description: '<p>Effects.</p>' }],
                description: '<p>Description.</p>',
                book: 'Monster Manual',
                page: 45
            };
            const result = normalizeMonster2024(monster);

            expect(result.version).toBe('2024');
            expect(result.armorClass).toBe(19);
            expect(result.armorClassDetails).toBe('AC 19 (natural armor)');
            expect(result.hitPoints).toBe(600);
            expect(result.initiativeDetails).toBe('+0');
            expect(result.abilityScores).toEqual({ str: 30, dex: 10 });
            expect(result.abilityScoreModifiers).toEqual({ str: 10, dex: 0 });
            expect(result.savingThrows).toEqual({ str: 10, dex: 0 });
            expect(result.skills).toEqual({ stealth: 5 });
            expect(result.legendaryResistance).toBe(3);
            expect(result.equipment).toEqual(['sword']);
            expect(result.habitat).toBe('mountains');
            expect(result.treasure).toBe('c');
            expect(result.regionalEffects).toEqual([{ name: 'Wild Magic', description: '<p>Effects.</p>' }]);
        });

        it('normalizes actions with 2024 fields', () => {
            const monster = {
                actions: [
                    {
                        name: 'Fire Breath',
                        description: '<p>30ft cone.</p>',
                        recharge: 'Recharge 5-6',
                        attack_bonus: 14,
                        save_dc: 18,
                        save_type: 'Dexterity',
                        save_effect: 'half damage'
                    }
                ]
            };
            const result = normalizeMonster2024(monster);

            expect(result.actions).toHaveLength(1);
            expect(result.actions[0].name).toBe('Fire Breath');
            expect(result.actions[0].recharge).toBe('Recharge 5-6');
            expect(result.actions[0].attackBonus).toBe(14);
            expect(result.actions[0].saveDc).toBe(18);
            expect(result.actions[0].saveType).toBe('Dexterity');
            expect(typeof result.actions[0].renderDescription).toBe('function');
        });

        // Bug B1 regression: the adapter used to read `damage_dice` / `damage`, keys that do not
        // exist in monsters.json (0 of 1639 actions), so every attack rendered "(melee) — damage".
        // The real keys are damage_dice_primary / damage_type_primary and friends.
        it('carries the real damage keys through (bug B1)', () => {
            const monster = {
                actions: [{
                    name: 'Talon',
                    description: '<p>Melee Weapon Attack.</p>',
                    attack_bonus: 4,
                    damage_dice_primary: '1d4 + 2',
                    damage_type_primary: 'slashing',
                    damage_dice_secondary: '1d4',
                    damage_type_secondary: 'poison',
                    reach: '5 ft.',
                    range: '30/120 ft.',
                }],
            };
            const result = normalizeMonster2024(monster);
            const action = result.actions[0];

            expect(action.damage_dice_primary).toBe('1d4 + 2');
            expect(action.damage_type_primary).toBe('slashing');
            expect(action.damage_dice_secondary).toBe('1d4');
            expect(action.damage_type_secondary).toBe('poison');
            expect(action.reach).toBe('5 ft.');
            expect(action.range).toBe('30/120 ft.');
            // The phantom keys are gone.
            expect(action.damageDice).toBeUndefined();
            expect(action.damage).toBeUndefined();
        });

        it('strips the automation block but keeps every other key', () => {
            const monster = {
                actions: [{
                    name: 'Multiattack',
                    automation: { type: 'multiattack', uses: 2 },
                    hit_conditions: ['grappled'],
                    dc_success: 'half',
                }],
            };
            const action = normalizeMonster2024(monster).actions[0];

            expect(action.automation).toBeUndefined();
            expect(action.hit_conditions).toEqual(['grappled']);
            expect(action.dc_success).toBe('half');
        });

        it('handles lair actions as array of strings', () => {
            const monster = {
                lair_actions: ['<p>Flame Burst</p>', '<p>Fear Wave</p>']
            };
            const result = normalizeMonster2024(monster);

            expect(result.lairActions.summary).toBeNull();
            expect(result.lairActions.actions).toEqual(['<p>Flame Burst</p>', '<p>Fear Wave</p>']);
            expect(result.lairActions.usage).toBeNull();
        });

        // Bug B7 regression: structured lair actions used to be flattened to their description
        // string, discarding damage dice / dc_success / zone / rescue_check.
        it('handles lair actions as array of objects', () => {
            const monster = {
                lair_actions: [
                    { name: 'Flame Burst', description: '<p>Flame Burst</p>' },
                    { name: 'Fear Wave', description: '<p>Fear Wave</p>' }
                ]
            };
            const result = normalizeMonster2024(monster);

            expect(result.lairActions.actions).toHaveLength(2);
            expect(result.lairActions.actions[0].name).toBe('Flame Burst');
            expect(result.lairActions.actions[0].description).toBe('<p>Flame Burst</p>');
        });

        it('keeps structured lair action detail (bug B7)', () => {
            const monster = {
                lair_actions: [{
                    name: 'Rockfalls',
                    description: '<p>Chunks of rock fall.</p>',
                    damage_dice_primary: '4d6',
                    damage_type_primary: 'Bludgeoning',
                    dc_success: 'half',
                    zone: { radius_ft: 20, noun: 'debris' },
                    rescue_check: { ability: 'Strength', dc: 10, ends: 'buried' },
                }],
            };
            const action = normalizeMonster2024(monster).lairActions.actions[0];

            expect(action.damage_dice_primary).toBe('4d6');
            expect(action.dc_success).toBe('half');
            expect(action.zone.radius_ft).toBe(20);
            expect(action.rescue_check.dc).toBe(10);
        });

        it('handles lair actions as object format', () => {
            const monster = {
                lair_actions: {
                    summary: '<p> Magical effects.</p>',
                    actions: ['<p>Effect 1</p>'],
                    usage: '10'
                }
            };
            const result = normalizeMonster2024(monster);

            expect(result.lairActions.summary).toBe('<p> Magical effects.</p>');
            expect(result.lairActions.actions).toEqual(['<p>Effect 1</p>']);
            expect(result.lairActions.usage).toBe('10');
        });

        it('handles lair actions as string', () => {
            const monster = {
                lair_actions: '<p>Single effect.</p>'
            };
            const result = normalizeMonster2024(monster);

            expect(result.lairActions.actions).toEqual(['<p>Single effect.</p>']);
            // Bare-string shape is a lair DESCRIPTION, not initiative-count actions —
            // the isProse marker drives the "Lair" vs "Lair Actions" heading in
            // MonsterCard.
            expect(result.lairActions.isProse).toBe(true);
        });

        it('does not set isProse for array or object lair actions', () => {
            const fromArray = normalizeMonster2024({ lair_actions: ['<p>Effect.</p>'] });
            const fromObject = normalizeMonster2024({
                lair_actions: { summary: 's', actions: ['<p>Effect.</p>'], usage: null }
            });

            expect(fromArray.lairActions.isProse).toBeUndefined();
            expect(fromObject.lairActions.isProse).toBeUndefined();
        });

        it('handles missing lair actions', () => {
            const monster = {};
            const result = normalizeMonster2024(monster);
            expect(result.lairActions).toEqual({});
        });

        it('defaults missing fields to empty/null', () => {
            const monster = {};
            const result = normalizeMonster2024(monster);

            expect(result.damageImmunities).toEqual([]);
            expect(result.damageResistances).toEqual([]);
            expect(result.damageVulnerabilities).toEqual([]);
            expect(result.conditionImmunities).toEqual([]);
            expect(result.bonusActions).toEqual([]);
            expect(result.environments).toBeNull();
            expect(result.allies).toBeNull();
            expect(result.enemies).toBeNull();
            expect(result.combatStrategy).toBeUndefined();
        });

        it('maps 2024 schema damage traits and condition immunities', () => {
            const monster = {
                damage_immunities: ['lightning', 'poison'],
                damage_resistances: ['necrotic'],
                damage_vulnerabilities: ['psychic'],
                condition_immunities: ['charmed', 'frightened'],
            };
            const result = normalizeMonster2024(monster);

            expect(result.damageImmunities).toEqual(['lightning', 'poison']);
            expect(result.damageResistances).toEqual(['necrotic']);
            expect(result.damageVulnerabilities).toEqual(['psychic']);
            expect(result.conditionImmunities).toEqual(['charmed', 'frightened']);
        });

        it('splits legacy mixed immunities into damage types and condition immunities', () => {
            const monster = {
                immunities: ['Poison', 'Thunder', 'Grappled', 'Paralyzed'],
                resistances: ['Cold', 'Fire'],
            };
            const result = normalizeMonster2024(monster);

            expect(result.damageImmunities).toEqual(['Poison', 'Thunder']);
            expect(result.conditionImmunities).toEqual(['Grappled', 'Paralyzed']);
            expect(result.damageResistances).toEqual(['Cold', 'Fire']);
        });

        it('maps combat-strategy', () => {
            const monster = {
                'combat-strategy': 'Open at range and close when hurt.'
            };
            const result = normalizeMonster2024(monster);

            expect(result.combatStrategy).toBe('Open at range and close when hurt.');
        });

        it('normalizes bonus actions', () => {
            const monster = {
                bonus_actions: [{ name: 'Shape-Shift', description: '<p>Shift form.</p>' }]
            };
            const result = normalizeMonster2024(monster);

            expect(result.bonusActions).toHaveLength(1);
            expect(result.bonusActions[0].name).toBe('Shape-Shift');
            expect(typeof result.bonusActions[0].renderDescription).toBe('function');
        });

        it('maps environments, allies and enemies', () => {
            const monster = {
                environments: ['mountain'],
                allies: ['orc', 'kobold'],
                enemies: ['gargoyle']
            };
            const result = normalizeMonster2024(monster);

            expect(result.environments).toEqual(['mountain']);
            expect(result.allies).toEqual(['orc', 'kobold']);
            expect(result.enemies).toEqual(['gargoyle']);
        });

        it('handles lair actions array with mixed types', () => {
            const monster = {
                lair_actions: ['string action', { description: 'object action' }, null]
            };
            const result = normalizeMonster2024(monster);

            // Strings pass through untouched; objects are normalised; null stays null.
            expect(result.lairActions.actions[0]).toBe('string action');
            expect(result.lairActions.actions[1].description).toBe('object action');
            expect(result.lairActions.actions[2]).toBeNull();
        });

        it('handles empty actions/traits/reactions arrays', () => {
            const monster = {
                actions: [],
                traits: [],
                reactions: [],
                legendary_actions: []
            };
            const result = normalizeMonster2024(monster);

            expect(result.actions).toEqual([]);
            expect(result.traits).toEqual([]);
            expect(result.reactions).toEqual([]);
            expect(result.legendaryActions).toEqual([]);
        });

        it('handles missing optional fields gracefully', () => {
            const monster = {
                name: 'Test Monster'
            };
            const result = normalizeMonster2024(monster);

            expect(result.index).toBeUndefined();
            expect(result.size).toBeUndefined();
            expect(result.type).toBeUndefined();
            expect(result.speed).toEqual({});
            expect(result.senses).toEqual({});
        });
    });
});
