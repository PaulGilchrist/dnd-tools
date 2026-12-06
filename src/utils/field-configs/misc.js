/**
 * Field registries for the small reference files: 2024/maneuvers, 2024/backgrounds,
 * wild-magic-surge, fighting-styles and names.
 *
 * Each entry is one of:
 *   { path: 'a.b.c', component: SomeComponent }   // rendered
 *   { path: 'a.b.c', exclude: 'reason' }          // deliberately not rendered
 *
 * Paths start at the top level of the file; array indices are transparent (see
 * src/utils/fieldCoverage.js). A path covers everything nested beneath it.
 */

export const maneuvers2024Fields = [
    { path: 'name', component: 'Maneuver2024' },
    { path: 'description', component: 'Maneuver2024' },

    // Mechanical summary of what the maneuver costs and what it does.
    { path: 'actionType', component: 'Maneuver2024' },
    { path: 'skills', component: 'Maneuver2024' },
    { path: 'initiativeBonus', component: 'Maneuver2024' },
    { path: 'dieExpression', component: 'Maneuver2024' },
    { path: 'value', component: 'Maneuver2024' },
    { path: 'range', component: 'Maneuver2024' },
    { path: 'trigger', component: 'Maneuver2024' },
    { path: 'ability', component: 'Maneuver2024' },
    { path: 'modifierAbility', component: 'Maneuver2024' },
    { path: 'saveType', component: 'Maneuver2024' },
    { path: 'saveAbility', component: 'Maneuver2024' },
    { path: 'conditionInflicted', component: 'Maneuver2024' },
    { path: 'damageBonus', component: 'Maneuver2024' },
    { path: 'duration', component: 'Maneuver2024' },
    { path: 'movement', component: 'Maneuver2024' },
    { path: 'sizeLimit', component: 'Maneuver2024' },
    { path: 'extraHpExpression', component: 'Maneuver2024' },
    { path: 'effect', component: 'Maneuver2024' },

    // The reaction block on Riposte.
    { path: 'reactionSaveType', component: 'Maneuver2024' },
    { path: 'reactionEffect', component: 'Maneuver2024' },
    { path: 'reactionDuration', component: 'Maneuver2024' },
    { path: 'reactionRange', component: 'Maneuver2024' },

    // NB no `index` entry: the file has none on any of the 20 maneuvers, so a registry entry for it
    // would report as stale. Cards are keyed on a slugified name instead, and the missing-index
    // quality rule flags the file upstream.
];

export const backgrounds2024Fields = [
    { path: 'index', component: 'Backgrounds2024' },
    { path: 'name', component: 'Backgrounds2024' },
    { path: 'description', component: 'Backgrounds2024' },
    { path: 'ability_scores', component: 'Backgrounds2024' },
    { path: 'feat', component: 'Backgrounds2024' },
    { path: 'skill_proficiencies', component: 'Backgrounds2024' },
    // Plural on all 16; the component used to read the singular and render an empty label.
    { path: 'tool_proficiencies', component: 'Backgrounds2024' },
    { path: 'equipment', component: 'Backgrounds2024' },

    // Hermit only.
    { path: 'features', component: 'Backgrounds2024' },
    { path: 'features.name', component: 'Backgrounds2024' },
    { path: 'features.description', component: 'Backgrounds2024' },

    { path: 'book', component: 'Backgrounds2024' },
    { path: 'page', component: 'Backgrounds2024' },
];

export const wildMagicSurgeFields = [
    { path: 'range', component: 'WildMagicSurge' },
    { path: 'duration', component: 'WildMagicSurge' },
    { path: 'effect', component: 'WildMagicSurge' },
];

export const fightingStylesFields = [
    { path: 'name', component: 'FightingStyles' },
    { path: 'description', component: 'FightingStyles' },
];

export const namesFields = [
    { path: 'index', component: 'Names' },
    { path: 'name', component: 'Names' },
    // 'race' or 'building' — picks which name shape to read.
    { path: 'type', component: 'Names' },
    // The heading above a race's family-name column ("Clan Names", "Virtue Names").
    { path: 'family_type', component: 'Names' },
    { path: 'lists', component: 'NameListTable' },
    { path: 'lists.males', component: 'Names' },
    { path: 'lists.females', component: 'Names' },
    { path: 'lists.family', component: 'Names' },
    // Building names: two columns rather than male/female.
    { path: 'lists.first', component: 'Names' },
    { path: 'lists.second', component: 'Names' },
];