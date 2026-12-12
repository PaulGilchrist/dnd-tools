// Shared enum vocabulary for the magic-items lane's select-backed filter axes
// (rarity, type, attunement) — ONE source of truth consumed by BOTH:
//   - the form (src/components/2024/magic-items/MagicItems2024FilterForm.jsx)
//     renders these options, and
//   - the URL boundary (src/utils/magicItemFilterUrl.js) clamps loaded params
//     to these values.
// The two consumers cannot drift: an option present in the form is
// automatically a valid URL param, and a bogus URL value can never produce a
// filter state the controlled <select> cannot represent (the
// bug-spells-enum-filter-params-unvalidated class, ad7bc95). Mirrors the
// shared-vocabulary pattern spellFilterOptions.js establishes.
//
// Rarity is the one axis whose option VALUES differ from their labels (the
// data carries lowercase rarity strings; the select displays title case), so
// it is a {value, label} pair array. Type and attunement use value === label
// and are plain string arrays.
//
// The type vocabulary mirrors the type vocabulary in magic-items.json (every
// unique `type` value in the shared dataset, so every item is reachable
// through this axis) — drift is locked by MagicItems2024FilterForm.test.jsx.

/**
 * Rarity select vocabulary — {value, label} pairs ('All' is the no-op
 * default; artifact is a rarity, covered by this axis, NOT a type option).
 */
export const MAGIC_ITEM_RARITY_OPTIONS = [
    { value: 'All', label: 'All' },
    { value: 'common', label: 'Common' },
    { value: 'uncommon', label: 'Uncommon' },
    { value: 'rare', label: 'Rare' },
    { value: 'very rare', label: 'Very Rare' },
    { value: 'legendary', label: 'Legendary' },
    { value: 'artifact', label: 'Artifact' }
];

/**
 * Type select vocabulary — value === label strings ('All' is the no-op
 * default). There is no Artifact TYPE: artifact is a rarity.
 */
export const MAGIC_ITEM_TYPE_OPTIONS = [
    'All',
    'Wondrous Item',
    'Rod',
    'Staff',
    'Wand',
    'Weapon',
    'Armor',
    'Shield',
    'Potion',
    'Scroll',
    'Ring',
    'Amulet'
];

/**
 * Attunement select vocabulary — value === label strings ('All' is the no-op
 * default). Literal text values, NOT true/false.
 */
export const MAGIC_ITEM_ATTUNEMENT_OPTIONS = [
    'All',
    'Required',
    'Not Required'
];