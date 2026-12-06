/**
 * Field registry for public/data/spells.json (5e) and public/data/2024/spells.json.
 *
 * Policy (see .opencode/plan/dnd-data-coverage/README.md):
 *   - Hand-written per-field components declare each field they read.
 *   - Generic renderers declare the node they consume, because they are explicitly generic over its
 *     contents. The slot/character-level scaling maps are keyed by level ("1".."9"), so the coarse
 *     node is declared rather than each individual level — listing them would report "stale" for a
 *     level a given spell does not scale at.
 *
 * Renderers:
 *   SpellCard      → index, name, level, school, ritual, classes, known/prepared/bookmarked
 *   SpellDetails   → castingTime, range, components, material, duration, concentration,
 *                    subclasses, areaOfEffect, attackType, travelMode, damage types,
 *                    savingThrow, statusEffects, description, higherLevel
 *   SpellDcInfo    → dc.dc_type, dc.dc_success, dc.description
 *   SpellScalingInfo → damage.damage_at_slot_level, damage.damage_at_character_level,
 *                      heal_at_slot_level, upcast_at_slot_level
 *
 * The two files differ: 5e has `materials` (plural) on one spell and `dc.description`; 2024 has
 * object-valued `status_effects` on seven spells and no `damage_at_character_level`.
 */

// SpellDetails reads these directly off the normalised spell.
const spellHeaderFields = [
    'index',
    'name',
    'level',
    'school',
    'ritual',
    'casting_time',
    'range',
    'components',
    'duration',
    'concentration',
    'classes',
    'subclasses',
    'description',
    'higher_level',
];

// Damage keys. The scaling maps are declared separately (coarse node).
const damageFields = [
    'damage_type',
    'damage_type_primary',
    'damage_type_secondary',
    'damage_dice_primary',
    'damage_dice_secondary',
].map((field) => ({ path: `damage.${field}`, component: 'SpellDetails' }));

// Nodes whose children are keyed by level; SpellScalingInfo is generic over them.
const scalingNodes = (fiveE) => [
    { path: 'damage.damage_at_slot_level', component: 'SpellScalingInfo' },
    // Magic-Missile-style scaling; 5e only in this data (11 spells).
    ...(fiveE ? [{ path: 'damage.damage_at_character_level', component: 'SpellScalingInfo' }] : []),
    { path: 'heal_at_slot_level', component: 'SpellScalingInfo' },
    { path: 'upcast_at_slot_level', component: 'SpellScalingInfo' },
];

const build = ({ fiveE = false } = {}) => [
    ...spellHeaderFields.map((field) => ({ path: field, component: 'SpellCard' })),

    // `material` — beast-bond (5e only) uses the plural `materials`; the adapter reads both.
    { path: 'material', component: 'SpellDetails' },
    ...(fiveE
        ? [{ path: 'materials', component: 'SpellDetails', note: 'beast-bond only; flagged upstream' }]
        : []),

    // formatAreaOfEffect handles both the 5e {type,size} and 2024 {shape,size} shapes.
    { path: 'area_of_effect', component: 'SpellDetails' },

    // 23 5e / 54 2024 spells. Rendered where present (Q3 decision).
    { path: 'attack_type', component: 'SpellDetails' },

    // 7 spells each: teleport / ethereal / planar.
    { path: 'travel_mode', component: 'SpellDetails' },

    // SpellDcInfo reads dc_type / dc_success / description.
    { path: 'dc', component: 'SpellDcInfo' },
    { path: 'dc.dc_type', component: 'SpellDcInfo' },
    { path: 'dc.dc_success', component: 'SpellDcInfo' },
    // 5e only — the 2024 file has no dc.description.
    ...(fiveE ? [{ path: 'dc.description', component: 'SpellDcInfo' }] : []),

    { path: 'damage', component: 'SpellDetails' },
    ...damageFields,
    ...scalingNodes(fiveE),

    // 5e: strings. 2024: mostly strings, seven objects carrying engine tokens.
    { path: 'status_effects', component: 'SpellDetails' },

];

export const spells5eFields = build({ fiveE: true });

export const spells2024Fields = build();