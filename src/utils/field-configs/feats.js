/**
 * Field registry for public/data/feats.json (5e) and public/data/2024/feats.json.
 *
 * Policy (see .opencode/plan/dnd-data-coverage/README.md):
 *   - Hand-written per-field components declare each field they read.
 *   - Generic renderers declare the node they consume.
 *
 * Renderers:
 *   Feat       (5e)   → index, name, prerequisite, description, benefits (string[]), rangeEffects
 *   Feat2024   (2024) → index, name, type, repeatable, description, prerequisites,
 *                       benefits ({name, description, type}[] — three are plain strings),
 *                       ability_score_increase, tags, rangeEffects
 *   RangeEffects      → the rangeEffects block, shared by both versions
 *
 * The two files share almost no shape: 5e `benefits` is `string[]`, 2024 is an object array; 5e has
 * `prerequisite` (a string), 2024 has `prerequisites` (an object).
 */

// Crossbow Expert, Sharpshooter and Spell Sniper — 3 feats per version. The key sets differ:
// `spellRangeBonus` exists only on the 2024 Spell Sniper, and `appliesToAttackType` only there too.
const SHARED_RANGE_FIELDS = ['ignoresMeleeDisadvantage', 'ignoresLongRangeDisadvantage', 'appliesToWeaponType'];

const rangeFields = (extra = []) => [
    ...SHARED_RANGE_FIELDS,
    ...extra,
].map((field) => ({ path: `rangeEffects.${field}`, component: 'RangeEffects' }));

export const feats5eFields = [
    { path: 'index', component: 'Feat' },
    { path: 'name', component: 'Feat' },
    { path: 'prerequisite', component: 'Feat' },
    { path: 'description', component: 'Feat' },
    // 5e benefits are plain strings.
    { path: 'benefits', component: 'Feat' },
    { path: 'rangeEffects', component: 'RangeEffects' },
    ...rangeFields(['appliesToAttackType']),
];

export const feats2024Fields = [
    { path: 'index', component: 'Feat2024' },
    { path: 'name', component: 'Feat2024' },
    { path: 'type', component: 'Feat2024' },
    { path: 'repeatable', component: 'Feat2024' },
    { path: 'description', component: 'Feat2024' },

    { path: 'prerequisites', component: 'Feat2024' },
    { path: 'prerequisites.level', component: 'Feat2024' },
    { path: 'prerequisites.ability_scores', component: 'Feat2024' },
    { path: 'prerequisites.ability_scores.name', component: 'Feat2024' },
    { path: 'prerequisites.ability_scores.minimum', component: 'Feat2024' },
    { path: 'prerequisites.feature', component: 'Feat2024' },
    { path: 'prerequisites.armor_training', component: 'Feat2024' },

    // Present on all 179 object benefits; the three string benefits (Alert feat) have no type.
    { path: 'benefits', component: 'Feat2024' },
    { path: 'benefits.name', component: 'Feat2024' },
    { path: 'benefits.description', component: 'Feat2024' },
    { path: 'benefits.type', component: 'Feat2024' },

    { path: 'ability_score_increase', component: 'Feat2024' },
    { path: 'ability_score_increase.scores', component: 'Feat2024' },
    // The literal string 'variable' on Ability Score Improvement.
    { path: 'ability_score_increase.amount', component: 'Feat2024' },
    { path: 'ability_score_increase.max_value', component: 'Feat2024' },

    { path: 'tags', component: 'Feat2024' },

    { path: 'rangeEffects', component: 'RangeEffects' },
    ...rangeFields(['appliesToAttackType', 'spellRangeBonus']),
];