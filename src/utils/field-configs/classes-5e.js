/**
 * Field registry for public/data/classes.json (5e).
 *
 * Policy (see .opencode/plan/dnd-data-coverage/README.md):
 *   - Hand-written per-field components declare each field they read, so a field upstream adds or
 *     removes cannot slip through silently.
 *   - Generic renderers (SpellSlotsInfo, ChoiceInfo/ChoiceGroup, ClassFeatureItem) declare the node
 *     they consume, because they are explicitly generic over its contents.
 *
 * Renderers:
 *   PlayerClassHeader / PlayerClasses  → index, name
 *   PlayerClassBasicInfo               → description, hit_die, proficiencies, proficiency_choices,
 *                                        saving_throws, languages, language_choices,
 *                                        spell_casting_ability (only when classHasSpellcasting),
 *                                        starting_wealth
 *   PlayerClass.jsx                    → book, page
 *   PlayerClassFeatures                → features (empty for all 12 classes; guard kept)
 *   PlayerClassLevels                  → class_levels.*
 *   PlayerClassSubclasses              → subclasses.*
 */

// SpellSlotsInfo is generic over spell_slots_level_1..9 and reads cantrips_known / spells_known /
// spell_type explicitly. The coarse `…spellcasting` entry below covers every slot key by prefix
// matching, so the individual keys are deliberately NOT listed — listing them would report
// "stale" for slot levels a given class simply does not have (5e subclasses top out at level 4).

// The twelve *Stats.jsx components read these fields one at a time.
const classSpecificFields = [
    'action_surges',
    'arcane_recovery_levels',
    'aura_range',
    'bardic_inspiration_die',
    'brutal_critical_dice',
    'channel_divinity_charges',
    'destroy_undead_cr',
    'extra_attacks',
    'favored_enemies',
    'favored_terrain',
    'indomitable_uses',
    'invocations_known',
    'ki_points',
    'magical_secrets_max_5',
    'magical_secrets_max_7',
    'magical_secrets_max_9',
    'metamagic_known',
    'mystic_arcanum_level_6',
    'mystic_arcanum_level_7',
    'mystic_arcanum_level_8',
    'mystic_arcanum_level_9',
    'rage_count',
    'rage_damage_bonus',
    'song_of_rest_die',
    'sorcery_points',
    'unarmored_movement',
    'wild_shape_fly',
    'wild_shape_max_cr',
    'wild_shape_swim',
].map((field) => ({ path: `class_levels.class_specific.${field}`, component: 'ClassSpecificStats' }));

// Object-valued class_specific fields, read field-by-field by their *Stats component.
const classSpecificObjectFields = [
    { path: 'class_levels.class_specific.martial_arts', fields: ['dice_count', 'dice_value'], component: 'MonkStats' },
    { path: 'class_levels.class_specific.sneak_attack', fields: ['dice_count', 'dice_value'], component: 'RogueStats' },
    { path: 'class_levels.class_specific.creating_spell_slots', fields: ['spell_slot_level', 'sorcery_point_cost'], component: 'SorcererStats' },
];

export const classes5eFields = [
    // ── class header / identity ────────────────────────────────────────────────
    { path: 'index', component: 'PlayerClassHeader' },
    { path: 'name', component: 'PlayerClassHeader' },
    { path: 'description', component: 'PlayerClassBasicInfo' },
    { path: 'hit_die', component: 'PlayerClassBasicInfo' },
    { path: 'proficiencies', component: 'PlayerClassBasicInfo' },
    { path: 'saving_throws', component: 'PlayerClassBasicInfo' },
    { path: 'languages', component: 'PlayerClassBasicInfo' },
    { path: 'starting_wealth', component: 'PlayerClassBasicInfo' },
    { path: 'book', component: 'PlayerClass' },
    { path: 'page', component: 'PlayerClass' },

    // Choice lists — ChoiceGroup / ChoiceInfo are generic over `choose` / `from`.
    { path: 'proficiency_choices', component: 'ChoiceGroup' },
    { path: 'language_choices', component: 'ChoiceInfo' },

    // Rendered only where the class actually casts (classHasSpellcasting); the 5e Barbarian data
    // carries a placeholder "Intelligence" and is suppressed. Flagged upstream.
    { path: 'spell_casting_ability', component: 'PlayerClassBasicInfo', condition: 'classHasSpellcasting' },

    // ── class-level features (empty for all 12 classes; guard kept) ────────────
    { path: 'features', component: 'PlayerClassFeatures' },

    // ── level progression ─────────────────────────────────────────────────────
    { path: 'class_levels', component: 'PlayerClassLevels' },
    { path: 'class_levels.level', component: 'LevelSelector' },
    { path: 'class_levels.ability_score_bonuses', component: 'AbilityScoreBonuses' },
    { path: 'class_levels.prof_bonus', component: 'ProficiencyBonus' },
    ...classSpecificFields,
    ...classSpecificObjectFields.flatMap((entry) => entry.fields.map((field) => ({
        path: `${entry.path}.${field}`,
        component: entry.component,
    }))),

    // FeatureSpecificInfo reads expertise.count / expertise.prerequisite / fighting_style.count.
    { path: 'class_levels.feature_specific.expertise.count', component: 'FeatureSpecificInfo' },
    { path: 'class_levels.feature_specific.expertise.prerequisite', component: 'FeatureSpecificInfo' },
    { path: 'class_levels.feature_specific.fighting_style.count', component: 'FeatureSpecificInfo' },

    // SpellcastingInfo is generic over the slot keys and reads cantrips_known / spells_known /
    // spell_type explicitly.
    { path: 'class_levels.spellcasting', component: 'SpellcastingInfo' },

    // ClassFeatureItem reads name / description / details / level / feature_specific generically.
    { path: 'class_levels.features', component: 'ClassFeatureItem' },

    // ── subclasses ─────────────────────────────────────────────────────────────
    { path: 'subclasses', component: 'PlayerClassSubclasses' },
    { path: 'subclasses.index', component: 'PlayerClassSubclasses' },
    { path: 'subclasses.name', component: 'PlayerClassSubclasses' },
    { path: 'subclasses.subclass_flavor', component: 'PlayerClassSubclasses' },
    { path: 'subclasses.description', component: 'PlayerClassSubclasses' },
    { path: 'subclasses.bonus_proficiencies', component: 'PlayerClassSubclasses' },
    { path: 'subclasses.bonus_skill_proficiencies', component: 'PlayerClassSubclasses' },
    { path: 'subclasses.hit_point_bonus_per_level', component: 'PlayerClassSubclasses' },
    { path: 'subclasses.features', component: 'PlayerClassSubclasses', note: 'empty for all 40 subclasses in current data; guard kept' },
    { path: 'subclasses.spells', component: 'usePlayerClassLogic.getSpells' },

    { path: 'subclasses.class_levels', component: 'PlayerClassSubclasses' },
    { path: 'subclasses.class_levels.level', component: 'PlayerClassSubclasses' },
    { path: 'subclasses.class_levels.spellcasting', component: 'SpellSlotsInfo' },
    { path: 'subclasses.class_levels.features', component: 'ClassFeatureItem' },

    // SubclassSpecificInfo reads aura_range / additional_magical_secrets_max_lvl.
    { path: 'subclasses.class_levels.subclass_specific.aura_range', component: 'SubclassSpecificInfo' },
    { path: 'subclasses.class_levels.subclass_specific.additional_magical_secrets_max_lvl', component: 'SubclassSpecificInfo' },
];
