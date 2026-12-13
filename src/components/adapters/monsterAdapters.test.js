// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { normalizeMonster2024 } from './monsterAdapters';

describe('monsterAdapters', () => {
    describe('normalizeMonster2024', () => {
        it('returns null for falsy input', () => {
            expect(normalizeMonster2024(null)).toBeNull();
            expect(normalizeMonster2024(undefined)).toBeNull();
            expect(normalizeMonster2024(0)).toBeNull();
        });

        it('normalizes a minimal monster and defaults every missing field', () => {
            const result = normalizeMonster2024({ index: 'goblin', name: 'Goblin' });

            // Pass-through and version stamp
            expect(result.index).toBe('goblin');
            expect(result.name).toBe('Goblin');
            expect(result.version).toBe('2024');

            // Absent optional fields stay absent or get neutral defaults
            expect(result.size).toBeUndefined();
            expect(result.speed).toEqual({});
            expect(result.senses).toEqual({});
            expect(result.actions).toEqual([]);
            expect(result.traits).toEqual([]);
            expect(result.bonusActions).toEqual([]);
            expect(result.reactions).toEqual([]);
            expect(result.legendaryActions).toEqual([]);
            expect(result.lairActions).toEqual({});
            expect(result.damageImmunities).toEqual([]);
            expect(result.conditionImmunities).toEqual([]);
            expect(result.environments).toBeNull();
            expect(result.allies).toBeNull();
            expect(result.enemies).toBeNull();
            expect(result.combatStrategy).toBeUndefined();
        });

        it('normalizes a monster with all fields', () => {
            const monster = {
                index: 'dragon',
                name: 'Red Dragon',
                size: 'Huge',
                type: 'dragon',
                subtype: 'good',
                alignment: 'chaotic evil',
                image: { url: 'https://example.com/dragon.png' },
                bookmarked: true,
                flavor_text: 'An ancient wyrm.',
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
                environments: ['mountain'],
                allies: ['orc', 'kobold'],
                enemies: ['gargoyle'],
                actions: [{ name: 'Bite', description: '<p>Attack.</p>' }],
                bonus_actions: [{ name: 'Shape-Shift', description: '<p>Shift form.</p>' }],
                traits: [{ name: 'Fear', description: '<p>DC 18.</p>' }],
                reactions: [{ name: 'Counter', description: '<p>Reaction.</p>' }],
                legendary_actions: [{ name: 'Wing', description: '<p>Damage.</p>' }],
                regional_effects: [{ name: 'Wild Magic', description: '<p>Effects.</p>' }],
                'combat-strategy': 'Open at range and close when hurt.',
                description: '<p>Description.</p>',
                book: 'Monster Manual',
                page: 45
            };
            const result = normalizeMonster2024(monster);

            expect(result.version).toBe('2024');
            expect(result.flavorText).toBe('An ancient wyrm.');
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
            expect(result.environments).toEqual(['mountain']);
            expect(result.allies).toEqual(['orc', 'kobold']);
            expect(result.enemies).toEqual(['gargoyle']);
            expect(result.bonusActions[0].name).toBe('Shape-Shift');
            expect(result.regionalEffects).toEqual([{ name: 'Wild Magic', description: '<p>Effects.</p>' }]);
            expect(result.combatStrategy).toBe('Open at range and close when hurt.');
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
            const action = normalizeMonster2024(monster).actions[0];

            expect(action.name).toBe('Fire Breath');
            expect(action.recharge).toBe('Recharge 5-6');
            // camelCase aliases the renderers read
            expect(action.attackBonus).toBe(14);
            expect(action.saveDc).toBe(18);
            expect(action.saveType).toBe('Dexterity');
            expect(action.saveEffect).toBe('half damage');
            // renderDescription must be callable and render the action's own description
            expect(action.renderDescription()).toEqual({ __html: '<p>30ft cone.</p>' });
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

        // Bug B7 regression: structured lair actions used to be flattened to their description
        // string, discarding damage dice / dc_success / zone / rescue_check.
        it('normalizes lair action arrays: strings pass through, objects keep full detail (bug B7)', () => {
            const monster = {
                lair_actions: [
                    '<p>Flame Burst</p>',
                    null,
                    {
                        name: 'Rockfalls',
                        description: '<p>Chunks of rock fall.</p>',
                        damage_dice_primary: '4d6',
                        damage_type_primary: 'Bludgeoning',
                        dc_success: 'half',
                        zone: { radius_ft: 20, noun: 'debris' },
                        rescue_check: { ability: 'Strength', dc: 10, ends: 'buried' },
                    },
                ],
            };
            const { summary, usage, isProse, actions } = normalizeMonster2024(monster).lairActions;

            expect(summary).toBeNull();
            expect(usage).toBeNull();
            expect(isProse).toBeUndefined();
            // Strings and nulls pass through untouched
            expect(actions[0]).toBe('<p>Flame Burst</p>');
            expect(actions[1]).toBeNull();
            // Structured entries keep every key — they must not be flattened to a description
            expect(actions[2].name).toBe('Rockfalls');
            expect(actions[2].description).toBe('<p>Chunks of rock fall.</p>');
            expect(actions[2].damage_dice_primary).toBe('4d6');
            expect(actions[2].dc_success).toBe('half');
            expect(actions[2].zone.radius_ft).toBe(20);
            expect(actions[2].rescue_check.dc).toBe(10);
        });

        it('normalizes the lair actions object format', () => {
            const result = normalizeMonster2024({
                lair_actions: {
                    summary: '<p>Magical effects.</p>',
                    actions: ['<p>Effect 1</p>'],
                    usage: '10'
                }
            });

            expect(result.lairActions.summary).toBe('<p>Magical effects.</p>');
            expect(result.lairActions.actions).toEqual(['<p>Effect 1</p>']);
            expect(result.lairActions.usage).toBe('10');
            expect(result.lairActions.isProse).toBeUndefined();
        });

        it('treats a bare-string lair_actions as prose', () => {
            const result = normalizeMonster2024({ lair_actions: '<p>Single effect.</p>' });

            expect(result.lairActions.actions).toEqual(['<p>Single effect.</p>']);
            // Bare-string shape is a lair DESCRIPTION, not initiative-count actions —
            // the isProse marker drives the "Lair" vs "Lair Actions" heading in MonsterCard.
            expect(result.lairActions.isProse).toBe(true);
        });

        // The split/precedence logic itself is covered in src/utils/monsterIrv.test.js; here we
        // only verify the adapter delegates to it and lands the results on the right fields.
        it('routes resolved IRV onto damage/condition immunity fields', () => {
            const result = normalizeMonster2024({
                damage_immunities: ['lightning', 'poison'],
                damage_resistances: ['necrotic'],
                damage_vulnerabilities: ['psychic'],
                condition_immunities: ['charmed', 'frightened'],
            });

            expect(result.damageImmunities).toEqual(['lightning', 'poison']);
            expect(result.damageResistances).toEqual(['necrotic']);
            expect(result.damageVulnerabilities).toEqual(['psychic']);
            expect(result.conditionImmunities).toEqual(['charmed', 'frightened']);
        });
    });
});