/**
 * Field registry for public/data/monsters.json.
 *
 * Policy (see .opencode/plan/dnd-data-coverage/README.md):
 *   - Hand-written per-field components declare each field they read.
 *   - Generic renderers declare the node they consume, because they are explicitly generic over its
 *     contents. `MonsterGenericFields` is the safety net: any action field the dedicated renderers
 *     do not recognise is rendered as a labelled key/value pair rather than dropped, so a field
 *     upstream adds is reachable without a code change here.
 *
 * Renderers:
 *   MonsterCard             → index, name, size, type, subtype, alignment, artist (image modal),
 *                             lair_actions summary/usage
 *   MonsterStats            → armorClass(+Details, +ScalesWithSlot), hitPoints, hitDice,
 *                             initiative(+Details), speed.*, artist (image credit)
 *   MonsterAbilityScores    → abilityScores, abilityScoreModifiers
 *   MonsterDefenses         → savingThrows, skills, IRV, senses, languages, environments, allies,
 *                             enemies, challengeRating, xp, legendaryResistance, proficiencyBonus,
 *                             equipment, habitat, treasure
 *   MonsterActions          → actions, traits, bonusActions, lairActions actions, usage, recharge
 *   MonsterReactions        → reactions
 *   MonsterLegendaryActions → legendaryActions
 *   MonsterActionDetails    → the structured action fields (damage, reach, range, DC, conditions, …)
 *   MonsterRays             → actions[].rays[]
 *   MonsterGenericFields    → everything else on an action, plus zone / variants / roar_stages
 *   MonsterProse            → flavorText, description, book, page, combatStrategy
 *   MonsterRegionalEffects  → regionalEffects
 *
 * NB `monsters.json` is a single dataset shared by both rule versions — there is no 5e/2024 split.
 *
 * The five action-shaped lists do NOT share a vocabulary, so the field lists below are per-list
 * rather than one shared set. Verified against the data:
 *   actions            68 keys (the full vocabulary)
 *   traits              5 keys
 *   bonus_actions      14 keys — uses `damage` / `damage_dice` / `damage_bonus`, not `_primary`
 *   reactions         22 keys
 *   legendary_actions 28 keys — adds `delegates_to`, `ability_check`, `self_heal`, …
 *   lair_actions.actions 15 keys — adds `rescue_check`
 */

// Fields MonsterActionDetails phrases. Per list, matching what the data actually carries.
const DETAIL_FIELDS = {
    actions: [
        'attack_bonus',
        'damage_dice_primary', 'damage_type_primary',
        'damage_dice_secondary', 'damage_type_secondary',
        'damage_dice_two_handed', 'damage_dice_ranged', 'flat_damage_secondary',
        'reach', 'range',
        'save_dc', 'save_type', 'save_effect', 'dc_success', 'escape_dc',
        'hit_conditions', 'secondary_condition', 'conditional_damage',
        'spell_save_dc', 'spell_attack_bonus', 'spellcasting_ability',
        'duration', 'uses', 'maxUses',
    ],
    traits: ['damage_dice_primary', 'damage_type_primary'],
    bonus_actions: ['damage', 'damage_bonus', 'damage_dice', 'range', 'save_dc', 'save_type',
        'save_effect', 'spellcasting_ability', 'uses', 'maxUses'],
    reactions: ['attack_bonus', 'damage_dice_primary', 'damage_type_primary', 'range', 'reach',
        'save_dc', 'save_type', 'save_effect', 'dc_success', 'spellcasting_ability', 'duration',
        'trigger', 'uses', 'maxUses'],
    legendary_actions: ['attack_bonus', 'damage_dice_primary', 'damage_type_primary',
        'damage_dice_secondary', 'damage_type_secondary', 'range', 'reach', 'save_dc', 'save_type',
        'save_effect', 'dc_success', 'spell_attack_bonus', 'hit_conditions', 'delegates_to',
        'uses', 'self_heal', 'save_target_effect'],
    lair_actions: ['attack_bonus', 'damage_dice_primary', 'damage_type_primary', 'range',
        'save_dc', 'save_type', 'save_effect', 'dc_success', 'duration'],
};

// Fields no dedicated renderer claims, so MonsterGenericFields renders them. Declared individually
// so an upstream rename surfaces as "stale" instead of slipping through the fallback unnoticed.
const GENERIC_FIELDS = {
    actions: [
        'advisory', 'advisory_message', 'conditions', 'form', 'grapple_ongoing_damage',
        'hit_ability_drain', 'hit_attacker_recover', 'hit_choice', 'hit_condition_roll',
        'hit_hp_max_reduce', 'hit_pull', 'hit_target_effect', 'hit_target_effect_ability',
        'hp_threshold_kill', 'immunity', 'index', 'once_per_turn', 'range_save', 'repeat_save',
        'save_attacker_recover', 'save_damage_dice', 'save_damage_type', 'save_hp_max_reduce',
        'save_margin', 'staged_paralysis', 'staged_petrify', 'staged_roar', 'staged_sleep',
        'strength_based', 'success_immunity', 'target_prerequisite', 'usage',
        'wound_bleed_die', 'wound_expires_minutes', 'wound_medicine_dc',
    ],
    traits: ['usage'],
    bonus_actions: ['usage'],
    reactions: ['advisory', 'advisory_message', 'usage', 'zone'],
    legendary_actions: ['ability_check', 'advisory', 'advisory_message', 'conditions', 'repeat_save',
        'success_immunity', 'target_prerequisite'],
    lair_actions: ['advisory', 'advisory_message', 'rescue_check', 'zone'],
};

// Sub-structures with their own renderer (or an explicit list render).
const STRUCTURED_FIELDS = {
    actions: [
        { field: 'rays', component: 'MonsterRays' },
        { field: 'zone', component: 'MonsterGenericFields' },
        { field: 'variants', component: 'MonsterGenericFields' },
        { field: 'roar_stages', component: 'MonsterGenericFields' },
    ],
};

const detailEntries = Object.entries(DETAIL_FIELDS).flatMap(([list, fields]) => fields.map((field) => ({
    path: `${list}.${field}`,
    component: 'MonsterActionDetails',
})));

const genericEntries = Object.entries(GENERIC_FIELDS).flatMap(([list, fields]) => fields.map((field) => ({
    path: `${list}.${field}`,
    component: 'MonsterGenericFields',
})));

const structuredEntries = Object.entries(STRUCTURED_FIELDS).flatMap(([list, fields]) => fields.map((entry) => ({
    path: `${list}.${entry.field}`,
    component: entry.component,
})));

// The data uses both short (`str`) and long (`strength`) ability keys, including mixed case
// (`Str`, `Cha`); 33 monsters mix the two spellings within one monster.
// Two spellings, and they do not carry the same shape: the lower/long-case keys hold
// `{ modifier }`, the capitalised short keys (`Str`, `Dex`, …) hold a bare number.
const OBJECT_ABILITY_KEYS = ['str', 'strength', 'dex', 'dexterity', 'con', 'constitution',
    'int', 'intelligence', 'wis', 'wisdom', 'cha', 'charisma'];
const BARE_ABILITY_KEYS = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha'];

const savingThrowFields = [
    ...OBJECT_ABILITY_KEYS.flatMap((key) => [
        { path: `saving_throws.${key}`, component: 'MonsterDefenses' },
        { path: `saving_throws.${key}.modifier`, component: 'MonsterDefenses' },
    ]),
    ...BARE_ABILITY_KEYS.map((key) => ({ path: `saving_throws.${key}`, component: 'MonsterDefenses' })),
];

const abilityScoreFields = ['str', 'dex', 'con', 'int', 'wis', 'cha'].flatMap((key) => [
    { path: `ability_scores.${key}`, component: 'MonsterAbilityScores' },
    { path: `ability_score_modifiers.${key}`, component: 'MonsterAbilityScores' },
]);

const speedFields = ['walk', 'burrow', 'climb', 'fly', 'hover', 'swim', 'other']
    .map((key) => ({ path: `speed.${key}`, component: 'MonsterStats' }));

const senseFields = ['blindsight', 'darkvision', 'truesight', 'tremorsense', 'passive_perception']
    .map((key) => ({ path: `senses.${key}`, component: 'MonsterDefenses' }));

export const monstersFields = [
    // ── identity / header ──────────────────────────────────────────────────────
    { path: 'index', component: 'MonsterCard' },
    { path: 'name', component: 'MonsterCard' },
    { path: 'size', component: 'MonsterCard' },
    { path: 'type', component: 'MonsterCard' },
    { path: 'subtype', component: 'MonsterCard' },
    { path: 'alignment', component: 'MonsterCard' },

    // ── stats block ────────────────────────────────────────────────────────────
    { path: 'armor_class', component: 'MonsterStats' },
    { path: 'armor_class_details', component: 'MonsterStats' },
    { path: 'armor_class_scales_with_slot', component: 'MonsterStats' },
    { path: 'hit_points', component: 'MonsterStats' },
    { path: 'hit_dice', component: 'MonsterStats' },
    { path: 'initiative', component: 'MonsterStats' },
    { path: 'initiative_details', component: 'MonsterStats' },
    { path: 'speed', component: 'MonsterStats' },
    ...speedFields,

    // Image credit — 368 of 636 monsters. Under the thumbnail and in the overlay.
    { path: 'artist', component: 'MonsterStats' },

    // ── abilities / defenses ───────────────────────────────────────────────────
    { path: 'ability_scores', component: 'MonsterAbilityScores' },
    { path: 'ability_score_modifiers', component: 'MonsterAbilityScores' },
    ...abilityScoreFields,
    { path: 'saving_throws', component: 'MonsterDefenses' },
    ...savingThrowFields,
    // Skills are keyed by display name ("Sleight of Hand", plus the upstream misspelling
    // "Preception"), so the node is declared rather than each individual skill.
    { path: 'skills', component: 'MonsterDefenses' },
    { path: 'senses', component: 'MonsterDefenses' },
    ...senseFields,
    { path: 'damage_immunities', component: 'MonsterDefenses' },
    { path: 'damage_resistances', component: 'MonsterDefenses' },
    { path: 'damage_vulnerabilities', component: 'MonsterDefenses' },
    { path: 'condition_immunities', component: 'MonsterDefenses' },
    // Plural spelling — carries the data on the 53 monsters where the singular key is empty.
    { path: 'conditions_immunities', component: 'MonsterDefenses' },
    { path: 'languages', component: 'MonsterDefenses' },
    { path: 'environments', component: 'MonsterDefenses' },
    { path: 'allies', component: 'MonsterDefenses' },
    { path: 'enemies', component: 'MonsterDefenses' },
    { path: 'challenge_rating', component: 'MonsterDefenses' },
    { path: 'xp', component: 'MonsterDefenses' },
    { path: 'legendary_resistance', component: 'MonsterDefenses' },
    { path: 'proficiency_bonus', component: 'MonsterDefenses' },
    { path: 'equipment', component: 'MonsterDefenses' },
    { path: 'habitat', component: 'MonsterDefenses' },
    { path: 'treasure', component: 'MonsterDefenses' },

    // ── action lists ───────────────────────────────────────────────────────────
    { path: 'actions', component: 'MonsterActions' },
    { path: 'traits', component: 'MonsterActions' },
    { path: 'bonus_actions', component: 'MonsterActions' },
    { path: 'reactions', component: 'MonsterReactions' },
    { path: 'legendary_actions', component: 'MonsterLegendaryActions' },
    ...detailEntries,
    ...genericEntries,
    ...structuredEntries,

    // ── lair actions ───────────────────────────────────────────────────────────
    { path: 'lair_actions', component: 'MonsterCard' },

    // ── regional effects / prose ───────────────────────────────────────────────
    { path: 'regional_effects', component: 'MonsterRegionalEffects' },
    { path: 'regional_effects.summary', component: 'MonsterRegionalEffects' },
    { path: 'regional_effects.effects', component: 'MonsterRegionalEffects' },
    { path: 'flavor_text', component: 'MonsterProse' },
    { path: 'description', component: 'MonsterProse' },
    { path: 'book', component: 'MonsterProse' },
    { path: 'page', component: 'MonsterProse' },
    { path: 'combat-strategy', component: 'MonsterProse' },

    // ── flag only ──────────────────────────────────────────────────────────────
    {
        path: 'armor_class_options',
        exclude: 'always [] on all 444 monsters that carry it — an upstream placeholder, reported '
            + 'by check-data-quality as `always-empty`.',
    },
];