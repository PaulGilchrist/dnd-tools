/**
 * Field registry for public/data/2024/classes.json.
 *
 * Policy (see .opencode/plan/dnd-data-coverage/README.md):
 *   - Hand-written per-field components declare each field they read, so a field upstream adds or
 *     removes cannot slip through silently.
 *   - Generic renderers (SpellSlotsInfo, ChoiceInfo/ChoiceGroup, MajorSpells2024) declare the node
 *     they consume, because they are explicitly generic over its contents.
 *
 * Renderers:
 *   PlayerClass2024            → index, class_description, orchestrates the blocks below
 *   PlayerClass2024Header      → name
 *   PlayerClass2024CoreTraits  → primary_ability, hit_point_die, saving_throw_proficiencies,
 *                                skill_proficiency_choices / skill_proficiencies_choices /
 *                                skill_proficiencies (one row, first key present),
 *                                weapon_proficiencies, armor_training, tool_proficiencies,
 *                                languages, spell_casting_ability (only when classHasSpellcasting),
 *                                starting_equipment
 *   PlayerClass2024Majors      → majors.*
 *   PlayerClass2024LevelProgression → class_levels.* plus the `required_major` gate labels
 *   ClassLevelRenderers        → the per-class level fields
 *   PlayerClass2024Multiclassing → multiclassing.*
 *
 * NB the 2024 file uses `majors` where 5e uses `subclasses`, and `class_description` where 5e uses
 * `description`.
 */

// SpellSlotsInfo is generic over spell_slots_level_1..9 and reads cantrips_known / spells_known /
// prepared_spells / spellCastingAbility / spell_type explicitly. The coarse `spellcasting` entries
// below cover every slot key by prefix matching, so the individual keys are deliberately NOT
// listed — listing them would report "stale" for slot levels a given class simply does not have.
// `required_major` is the exception: it is read by the level-progression gate, not by the renderer,
// so it gets its own (longer) entry.

// The ten per-class info components read these one at a time.
const classLevelFields = [
    'bardic_die',
    'beast_fly_speed',
    'beast_known_forms',
    'beast_max_cr',
    'channel_divinity',
    'eldritch_invocations',
    'extra_attacks',
    'favored_enemy',
    'focus_points',
    'martial_arts_die',
    'pact_slot_levels',
    'rage_damage',
    'rages',
    'second_wind',
    'sneak_attack_num_d6',
    'sorcery_points',
    'superiority_dice',
    'unarmored_movement_increase',
    'weapon_mastery',
    'wild_shape',
].map((field) => ({ path: `class_levels.${field}`, component: 'ClassLevelRenderers' }));

// `class_specific` is read field-by-field by ClassSpecificInfo.
const classSpecificFields = [
    'arcane_recovery_levels',
    'magical_secrets',
].map((field) => ({ path: `class_levels.class_specific.${field}`, component: 'ClassSpecificInfo' }));

export const classes2024Fields = [
    // ── class header / identity ────────────────────────────────────────────────
    { path: 'index', component: 'PlayerClass2024' },
    { path: 'name', component: 'PlayerClass2024Header' },
    { path: 'class_description', component: 'PlayerClass2024' },

    // ── core traits ────────────────────────────────────────────────────────────
    { path: 'primary_ability', component: 'PlayerClass2024CoreTraits' },
    { path: 'hit_point_die', component: 'PlayerClass2024CoreTraits' },
    { path: 'saving_throw_proficiencies', component: 'PlayerClass2024CoreTraits' },
    // Three near-identically-named keys for one concept; every class carries exactly one of them.
    // Rendered as a single "Skill Proficiencies" row, first key present. Flagged upstream.
    { path: 'skill_proficiency_choices', component: 'PlayerClass2024CoreTraits' },
    { path: 'skill_proficiencies_choices', component: 'PlayerClass2024CoreTraits' },
    { path: 'skill_proficiencies', component: 'PlayerClass2024CoreTraits' },
    { path: 'weapon_proficiencies', component: 'PlayerClass2024CoreTraits' },
    { path: 'armor_training', component: 'PlayerClass2024CoreTraits' },
    // Empty string on the Barbarian; the guard skips it.
    { path: 'tool_proficiencies', component: 'PlayerClass2024CoreTraits' },
    { path: 'languages', component: 'PlayerClass2024CoreTraits' },
    { path: 'starting_equipment', component: 'PlayerClass2024CoreTraits' },

    // ChoiceInfo is generic over `choose` / `from`.
    { path: 'language_choices', component: 'ChoiceInfo' },

    // Rendered only where the class actually casts (classHasSpellcasting). The 2024 Barbarian does
    // — Path of the Wild Heart — so unlike the 5e answer it renders here. Flagged upstream.
    { path: 'spell_casting_ability', component: 'PlayerClass2024CoreTraits', condition: 'classHasSpellcasting' },

    // ── level progression ─────────────────────────────────────────────────────
    { path: 'class_levels', component: 'PlayerClass2024LevelProgression' },
    { path: 'class_levels.level', component: 'LevelSelector' },
    { path: 'class_levels.proficiency_bonus', component: 'PlayerClass2024LevelProgression' },
    ...classLevelFields,
    ...classSpecificFields,

    // FeatureSpecificInfo reads expertise.count / expertise.prerequisite / fighting_style.count.
    { path: 'class_levels.feature_specific', component: 'FeatureSpecificInfo' },
    { path: 'class_levels.feature_specific.expertise', component: 'FeatureSpecificInfo' },
    { path: 'class_levels.feature_specific.fighting_style', component: 'FeatureSpecificInfo' },

    // EnergyInfo reads energy_die_num / energy_die_type; required_major drives the "Requires:" gate.
    { path: 'class_levels.energy', component: 'EnergyInfo' },
    { path: 'class_levels.energy.required_major', component: 'PlayerClass2024LevelProgression' },

    // SpellcastingInfo is generic over the slot keys and reads cantrips_known / spells_known /
    // prepared_spells / spellCastingAbility / spell_type explicitly.
    { path: 'class_levels.spellcasting', component: 'SpellcastingInfo' },
    { path: 'class_levels.spellcasting.required_major', component: 'PlayerClass2024LevelProgression' },

    // The feature list reads name / level / description generically and badges `type`.
    { path: 'class_levels.features', component: 'ClassFeatureItem' },

    // ── majors (2024's name for subclasses) ───────────────────────────────────
    { path: 'majors', component: 'PlayerClass2024Majors' },
    { path: 'majors.name', component: 'PlayerClass2024Majors' },
    { path: 'majors.subtitle', component: 'PlayerClass2024Majors' },
    { path: 'majors.description', component: 'PlayerClass2024Majors' },
    { path: 'majors.bonus_proficiencies', component: 'PlayerClass2024Majors' },
    { path: 'majors.bonus_skill_proficiencies', component: 'PlayerClass2024Majors' },
    { path: 'majors.hit_point_bonus_per_level', component: 'PlayerClass2024Majors' },
    { path: 'majors.spell_casting_ability', component: 'PlayerClass2024Majors' },

    // ChoiceGroup is generic over a list of `{ choose, from }` entries.
    { path: 'majors.skill_proficiencies_choices', component: 'ChoiceGroup' },

    // All-zero on Monk / Warrior of Mercy; SpellSlotsInfo returns null for an empty block (Q3).
    { path: 'majors.spellcasting', component: 'SpellSlotsInfo' },

    // MajorSpells2024 reads name / level generically and groups by landType when present.
    { path: 'majors.spells', component: 'MajorSpells2024' },

    // WildMagicSurgeTable2024 collapses min/max into a "Roll" column and prints `effect`.
    { path: 'majors.wild_magic_surge_table', component: 'WildMagicSurgeTable2024' },

    // Majors' feature list reads name / level / description / casting_time / proficiency_choices.
    { path: 'majors.features', component: 'PlayerClass2024Majors' },
    {
        path: 'majors.features.type',
        exclude: 'Q4: every feature inside a major is a subclass feature, so the (Subclass) badge '
            + 'would be redundant here; it stays on the level-progression view only.',
    },

    // ── multiclassing ─────────────────────────────────────────────────────────
    { path: 'multiclassing', component: 'PlayerClass2024Multiclassing' },
    { path: 'multiclassing.requirements', component: 'PlayerClass2024Multiclassing' },
    { path: 'multiclassing.core_traits_gained', component: 'PlayerClass2024Multiclassing' },
    { path: 'multiclassing.features_gained', component: 'PlayerClass2024Multiclassing' },
];