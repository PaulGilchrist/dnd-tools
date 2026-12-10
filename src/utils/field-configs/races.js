/**
 * Field registry for public/data/races.json (5e) and public/data/2024/races.json.
 *
 * Policy (see .opencode/plan/dnd-data-coverage/README.md):
 *   - Hand-written per-field components declare each field they read.
 *   - Generic renderers (ChoiceInfo) declare the node they consume, because they are explicitly
 *     generic over `choose` / `from`.
 *
 * Renderers (5e):
 *   RaceItem   → index, name, size, speed, size_description, age, alignment, ability_bonuses,
 *                damage_resistance, starting_proficiencies, languages, language_desc, book, page
 *   RaceTrait  → traits[].{name, description, proficiency_choices}
 *   Subraces   → subraces.* including racial_traits[].{proficiencies, trait_specific}
 *
 * Renderers (2024):
 *   RaceItem2024       → name (slugified id), creature_type, size, speed, description,
 *                        damage_resistance, languages
 *   RaceComponents2024 → traits[], subraces[] (languages, traits, damage_resistance,
 *                        hit_point_bonus_per_level)
 *
 * The two files have almost nothing in common: 5e races carry ability scores, age and alignment;
 * 2024 races carry none of those (correct 2024 rules) and instead carry `creature_type`.
 */

// ── 5e ──────────────────────────────────────────────────────────────────────────
const race5eHeaderFields = [
    'index',
    'name',
    'size',
    'speed',
    'size_description',
    'age',
    'alignment',
    'description',
    'book',
    'page',
    'languages',
    'language_desc',
].map((field) => ({ path: field, component: 'RaceItem' }));

const race5eDetailFields = [
    'ability_bonuses',
    'ability_bonuses.ability_score',
    'ability_bonuses.bonus',
    'damage_resistance',
    'starting_proficiencies',
].map((field) => ({ path: field, component: 'RaceItem' }));

// ChoiceInfo is generic over `choose` / `from`.
const race5eChoiceFields = [
    'starting_proficiency_options',
    'language_options',
    'ability_bonus_options',
    'ability_bonus_options.from',
    'traits.proficiency_choices',
].map((field) => ({ path: field, component: 'ChoiceInfo' }));

const race5eTraitFields = ['traits', 'traits.name', 'traits.description', 'traits.index', 'traits.proficiencies']
    .map((field) => ({ path: field, component: 'RaceTrait' }));

const race5eSubraceFields = [
    'subraces',
    'subraces.name',
    'subraces.index',
    'subraces.description',
    'subraces.speed',
    'subraces.damage_resistance',
    'subraces.starting_proficiencies',
    'subraces.languages',
    'subraces.hit_point_bonus_per_level',
    'subraces.ability_bonuses',
    'subraces.ability_bonuses.ability_score',
    'subraces.ability_bonuses.bonus',
    'subraces.racial_traits',
    'subraces.racial_traits.name',
    'subraces.racial_traits.index',
    'subraces.racial_traits.description',
    'subraces.racial_traits.proficiencies',
].map((field) => ({ path: field, component: 'Subraces' }));

const race5eSubraceChoiceFields = [
    'subraces.language_options',
    'subraces.racial_traits.trait_specific',
    'subraces.racial_traits.trait_specific.spell_options',
].map((field) => ({ path: field, component: 'ChoiceInfo' }));

export const races5eFields = [
    ...race5eHeaderFields,
    ...race5eDetailFields,
    ...race5eChoiceFields,
    ...race5eTraitFields,
    ...race5eSubraceFields,
    ...race5eSubraceChoiceFields,
    {
        path: 'subraces.race',
        exclude: 'an empty {} on 5 subraces (Mountain Dwarf, Wood Elf, Dark Elf, Forest Gnome, Stout '
            + 'Halfling) — an upstream placeholder carrying no data.',
    },
];

// ── 2024 ────────────────────────────────────────────────────────────────────────
export const races2024Fields = [
    // No `index` exists on any 2024 race; RaceItem2024 keys on the slugified name instead.
    { path: 'name', component: 'RaceItem2024' },
    { path: 'creature_type', component: 'RaceItem2024' },
    { path: 'size', component: 'RaceItem2024' },
    { path: 'speed', component: 'RaceItem2024' },
    { path: 'description', component: 'RaceItem2024' },
    { path: 'damage_resistance', component: 'RaceItem2024' },
    { path: 'languages', component: 'RaceItem2024' },

    { path: 'traits', component: 'RaceTraits' },
    { path: 'traits.name', component: 'RaceTraits' },
    { path: 'traits.description', component: 'RaceTraits' },
    { path: 'traits.proficiency_choices', component: 'ChoiceInfo' },

    { path: 'subraces', component: 'RaceSubraces' },
    { path: 'subraces.name', component: 'RaceSubraces' },
    { path: 'subraces.description', component: 'RaceSubraces' },
    { path: 'subraces.languages', component: 'RaceSubraces' },
    { path: 'subraces.damage_resistance', component: 'RaceSubraces' },
    { path: 'subraces.hit_point_bonus_per_level', component: 'RaceSubraces' },
    { path: 'subraces.traits', component: 'RaceSubraces' },
    { path: 'subraces.traits.name', component: 'RaceSubraces' },
    { path: 'subraces.traits.description', component: 'RaceSubraces' },

    {
        path: 'subtypes',
        exclude: 'present on exactly one race (Halfling) and always [] — an upstream placeholder.',
    },
];