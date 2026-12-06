/**
 * Field registry for public/data/magic-items.json.
 *
 * One dataset, shared by both rule versions — there is no `2024/magic-items.json`.
 *
 * Renderers:
 *   MagicItemCard        → index, name, type, rarity, requiresAttunement, subtype, description
 *   MagicItemSections    → charge_system, damage, saving_throws, advantage_disadvantage,
 *                          conditions, resistances, immunities, curse, sentience, duration,
 *                          action_types, properties, attunement_requirements
 *   MagicItemSpellcasting→ spell_casting
 *   MagicItemBonuses     → bonuses
 *   MagicItemTables      → table_effects, spell_scroll_details
 *   MagicItemArtifact    → artifact_properties
 *   MagicItemTraits      → light_properties, healing_properties, temporary_hit_points, cooldown,
 *                          special_effects, ability_checks, conditions_immunity,
 *                          disadvantage_disadvantage, speed, range
 *   MagicItemStats       → armor_class, hit_points, darkvision, alignment, languages, exhaustion
 *
 * The adapter (src/components/adapters/magicItemAdapters.js) renames several keys on the way
 * through — `table_effects` → `tableEffects`, and so on. Paths here are the **data** paths, which
 * is what check-data-coverage.mjs walks.
 */

const HEADER_FIELDS = ['index', 'name', 'type', 'rarity', 'requiresAttunement', 'subtype', 'description']
    .map((field) => ({ path: field, component: 'MagicItemCard' }));

const SECTION_FIELDS = [
    'charge_system',
    'charge_system.total_charges',
    'charge_system.regain_type',
    'charge_system.regain_formula',
    'charge_system.destroy_on_exhaust',
    'damage',
    'damage.damage_dice',
    'damage.damage_type',
    'damage.extra_damage',
    'saving_throws',
    'saving_throws.dc',
    'saving_throws.ability',
    'saving_throws.skill',
    'saving_throws.effect_on_fail',
    'saving_throws.effect_on_success',
    'advantage_disadvantage',
    'advantage_disadvantage.advantage_on',
    'advantage_disadvantage.disadvantage_on',
    'conditions',
    'resistances',
    'immunities',
    'curse',
    'curse.description',
    'curse.removal',
    'sentience',
    'sentience.alignment',
    'sentience.intelligence',
    'sentience.wisdom',
    'sentience.charisma',
    'sentience.darkvision',
    'sentience.languages',
    'sentience.personality',
    'sentience.communication',
    'duration',
    'action_types',
    'properties',
    'attunement_requirements',
].map((field) => ({ path: field, component: 'MagicItemSections' }));

const SPELL_CASTING_FIELDS = [
    'spell_casting',
    'spell_casting.save_dc',
    'spell_casting.attack_bonus',
    'spell_casting.ability',
    'spell_casting.skill',
    'spell_casting.spell_name',
    'spell_casting.level',
    'spell_casting.range',
    'spell_casting.times',
    'spell_casting.max_spell_level',
    'spell_casting.max_storage_levels',
    'spell_casting.spells',
    'spell_casting.spells.name',
    'spell_casting.spells.level',
    'spell_casting.spells.charge_cost',
    'spell_casting.spells.component',
    'spell_casting.spells.note',
].map((field) => ({ path: field, component: 'MagicItemSpellcasting' }));

const BONUS_FIELDS = [
    'bonuses',
    'bonuses.attack_bonus',
    'bonuses.damage_bonus',
    'bonuses.spell_attack_bonus',
    'bonuses.spell_save_dc_bonus',
    'bonuses.ac_bonus',
    'bonuses.saving_throw_bonus',
    'bonuses.ability_check_bonus',
    'bonuses.strength_check_bonus',
    'bonuses.proficiency_bonus',
    // Singular and plural are the same idea; both are rendered.
    'bonuses.ability',
    'bonuses.abilities',
    'bonuses.ability_score_increase',
    'bonuses.ability_score_increase.ability',
    'bonuses.ability_score_increase.amount',
    'bonuses.ability_score_increase.maximum',
].map((field) => ({ path: field, component: 'MagicItemBonuses' }));

const TABLE_FIELDS = [
    'table_effects',
    'table_effects.roll_range',
    'table_effects.effect',
    'table_effects.spell_level',
    'table_effects.rarity',
    'table_effects.save_dc',
    'table_effects.attack_bonus',
    'spell_scroll_details',
    'spell_scroll_details.save_dc_by_level',
    'spell_scroll_details.attack_bonus_by_level',
].map((field) => ({ path: field, component: 'MagicItemTables' }));

const ARTIFACT_FIELDS = [
    'artifact_properties',
    'artifact_properties.random_beneficial_properties',
    'artifact_properties.random_beneficial_properties.minor_count',
    'artifact_properties.random_beneficial_properties.major_count',
    'artifact_properties.random_detrimental_properties',
    'artifact_properties.random_detrimental_properties.minor_count',
    'artifact_properties.random_detrimental_properties.major_count',
    'artifact_properties.destroy_conditions',
].map((field) => ({ path: field, component: 'MagicItemArtifact' }));

const TRAIT_FIELDS = [
    'light_properties',
    'light_properties.bright_light_radius',
    'light_properties.dim_light_radius',
    'light_properties.light_type',
    'healing_properties',
    'healing_properties.hit_points_regained',
    'temporary_hit_points',
    'temporary_hit_points.amount',
    'temporary_hit_points.duration',
    'cooldown',
    'special_effects',
    'special_effects.name',
    'special_effects.description',
    'ability_checks',
    'ability_checks.dc',
    'ability_checks.ability',
    'ability_checks.description',
    'conditions_immunity',
    'disadvantage_disadvantage',
    'disadvantage_disadvantage.disadvantage_on',
    'speed',
    'speed.base_speed',
    'speed.fly_speed',
    'speed.swim_speed',
    'speed.climb_speed',
    'range',
    'range.normal',
    'range.long',
    'range.melee',
    'range.melee_range',
    'range.ranged_range',
    'range.ranged_range.normal',
    'range.ranged_range.long',
    'range.cone',
    'range.awareness_range',
    'range.command_range',
    'range.thunderclap_range',
    'range.earthquake_radius',
    'range.area_of_effect',
    'range.area_of_effect.shape',
    'range.area_of_effect.size',
].map((field) => ({ path: field, component: 'MagicItemTraits' }));

const STAT_FIELDS = [
    'armor_class',
    'hit_points',
    'darkvision',
    'alignment',
    'languages',
    'exhaustion',
    'exhaustion.levels',
    'exhaustion.condition',
].map((field) => ({ path: field, component: 'MagicItemStats' }));

export const magicItemsFields = [
    ...HEADER_FIELDS,
    ...SECTION_FIELDS,
    ...SPELL_CASTING_FIELDS,
    ...BONUS_FIELDS,
    ...TABLE_FIELDS,
    ...ARTIFACT_FIELDS,
    ...TRAIT_FIELDS,
    ...STAT_FIELDS,
    {
        path: 'weight_capacity',
        exclude: '36 items, but the units are undocumented and the values mix carrying-capacity '
            + 'multipliers (0.5, 1, 2, …, 10) with weights in pounds (400, 500, 3000, 8000). '
            + 'Rendering "×500" or "8000×" would be a guess. Flagged upstream; see README Q3.',
    },
];