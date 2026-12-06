/**
 * Field registries for the small standalone reference files that have their own page.
 *
 * These were listed in plan 07 Part E as "already complete", but their registries were empty —
 * the components render the fields, nothing *declared* them. A component rendering a field is not
 * the same as the coverage check knowing about it.
 *
 * Each entry is one of:
 *   { path: 'a.b.c', component: SomeComponent }   // rendered
 *   { path: 'a.b.c', exclude: 'reason' }          // deliberately not rendered
 */

export const conditionsFields = [
    { path: 'index', component: 'Conditions' },
    { path: 'name', component: 'Conditions' },
    { path: 'description', component: 'Conditions' },
    // '5e' / '2024' — decides whether the condition shows in the current rule version.
    { path: 'rules', component: 'Conditions' },
];

export const abilityScoresFields = [
    { path: 'index', component: 'AbilityScores' },
    { path: 'name', component: 'AbilityScores' },
    { path: 'full_name', component: 'AbilityScores' },
    { path: 'description', component: 'AbilityScores' },
    // The skills keyed to this ability.
    { path: 'skills', component: 'AbilityScores' },
];

export const monsterTypesFields = [
    { path: 'index', component: 'MonsterLore' },
    { path: 'name', component: 'MonsterLore' },
    { path: 'description', component: 'MonsterLore' },
    { path: 'book', component: 'MonsterLore' },
    { path: 'page', component: 'MonsterLore' },
    // Which monsters belong to the type.
    { path: 'monsters', component: 'MonsterLore' },
    { path: 'trait_modifiers', component: 'MonsterLore' },
];

export const monsterSubtypesFields = [
    { path: 'index', component: 'MonsterLore' },
    { path: 'name', component: 'MonsterLore' },
    { path: 'type', component: 'MonsterLore' },
    { path: 'description', component: 'MonsterLore' },
    { path: 'habitat', component: 'MonsterLore' },
    { path: 'treasure', component: 'MonsterLore' },
    { path: 'short-description', component: 'MonsterLore' },
    { path: 'monsters', component: 'MonsterLore' },
];

export const locationsFields = [
    { path: 'index', component: 'Locations' },
    { path: 'name', component: 'Locations' },
    { path: 'type', component: 'Locations' },
    { path: 'description', component: 'Locations' },
    { path: 'image', component: 'Locations' },
    { path: 'parent', component: 'Locations' },
    { path: 'book', component: 'Locations' },
    { path: 'page', component: 'Locations' },
];

export const rulesFields = [
    { path: 'index', component: 'Rules' },
    { path: 'name', component: 'Rules' },
    { path: 'description', component: 'Rules' },
    { path: 'subsections', component: 'Rules' },
    { path: 'subsections.index', component: 'Rules' },
    { path: 'subsections.name', component: 'Rules' },
    { path: 'subsections.description', component: 'Rules' },
    { path: 'subsections.book', component: 'Rules' },
    { path: 'subsections.rules', component: 'Rules' },
];

export const weaponPropertiesFields = [
    { path: 'index', component: 'EquipmentItems' },
    { path: 'name', component: 'EquipmentItems' },
    { path: 'description', component: 'EquipmentItems' },
];

export const weaponMastery2024Fields = [
    { path: 'name', component: 'WeaponMastery2024' },
    { path: 'description', component: 'WeaponMastery2024' },
];