// Shared enum vocabulary for the monster lane's select-backed filter axes
// (size, type) — ONE source of truth consumed by BOTH:
//   - the form (src/components/2024/monsters/Monster2024FilterControls.jsx)
//     renders these options, and
//   - the URL boundary (src/utils/monsterFilterUrl.js) clamps loaded params
//     to these values.
// The two consumers cannot drift: an option present in the form is
// automatically a valid URL param, and a bogus URL value can never produce a
// filter state the controlled <select> cannot represent (the
// bug-spells-enum-filter-params-unvalidated class, ad7bc95). Mirrors the
// shared-vocabulary pattern spellFilterOptions.js establishes.
//
// {value, label} pairs like SelectFilter consumes — the "All" sentinel
// carries a distinct display label ("All Sizes" / "All Types") while every
// other option has value === label. The URL boundary validates against the
// VALUES (the state the controlled <select> can represent).
//
// The type vocabulary must cover every `type` value in the consolidated
// monsters.json (the useMonsterFilter predicate is a case-insensitive exact
// match) — drift is locked two-way by
// Monster2024FilterControls.typeVocabulary.test.jsx.

/**
 * Size select vocabulary — 'All' (displayed "All Sizes") is the no-op
 * default.
 */
export const MONSTER_SIZE_OPTIONS = [
    { value: 'All', label: 'All Sizes' },
    { value: 'Tiny', label: 'Tiny' },
    { value: 'Small', label: 'Small' },
    { value: 'Medium', label: 'Medium' },
    { value: 'Large', label: 'Large' },
    { value: 'Huge', label: 'Huge' },
    { value: 'Gargantuan', label: 'Gargantuan' }
];

/**
 * Type select vocabulary — 'All' (displayed "All Types") is the no-op
 * default. Swarm joined on 2026-12-11 with the upstream normalization of
 * "swarm of Tiny beasts" into "Swarm" (dnd-tools QA
 * bug-monster-type-filter-vocabulary).
 */
export const MONSTER_TYPE_OPTIONS = [
    { value: 'All', label: 'All Types' },
    { value: 'Aberration', label: 'Aberration' },
    { value: 'Beast', label: 'Beast' },
    { value: 'Celestial', label: 'Celestial' },
    { value: 'Construct', label: 'Construct' },
    { value: 'Dragon', label: 'Dragon' },
    { value: 'Elemental', label: 'Elemental' },
    { value: 'Fey', label: 'Fey' },
    { value: 'Fiend', label: 'Fiend' },
    { value: 'Giant', label: 'Giant' },
    { value: 'Humanoid', label: 'Humanoid' },
    { value: 'Monstrosity', label: 'Monstrosity' },
    { value: 'Ooze', label: 'Ooze' },
    { value: 'Plant', label: 'Plant' },
    { value: 'Swarm', label: 'Swarm' },
    { value: 'Undead', label: 'Undead' }
];