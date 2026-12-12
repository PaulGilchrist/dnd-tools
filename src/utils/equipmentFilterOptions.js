// Shared enum vocabulary for the equipment lane's select-backed filter axes
// (category, range, property) — ONE source of truth consumed by BOTH:
//   - the form (src/components/equipment-items/EquipmentFilterForm.jsx)
//     renders these options, and
//   - the URL boundary (src/utils/equipmentFilterUrl.js) clamps loaded params
//     to these values.
// The two consumers cannot drift: an option present in the form is
// automatically a valid URL param, and a bogus URL value can never produce a
// filter state the controlled <select> cannot represent (the
// bug-spells-enum-filter-params-unvalidated class, ad7bc95). Mirrors the
// shared-vocabulary pattern spellFilterOptions.js establishes.
//
// All three axes use value === label, so each vocabulary is a plain array of
// strings. Range and Property only render for the Weapon category (the
// showEquipmentItem predicate only applies them there) — a URL carrying them
// under another category is inert, exactly like the form state before the
// category switch. The property vocabulary mirrors the `properties` values in
// equipment.json — drift is locked by EquipmentFilterForm.test.jsx.

/**
 * Category select vocabulary — 'All' is the no-op default.
 */
export const EQUIPMENT_CATEGORY_OPTIONS = [
    'All',
    'Adventuring Gear',
    'Armor',
    'Material',
    'Mounts and Vehicles',
    'Property',
    'Tools',
    'Weapon'
];

/**
 * Range select vocabulary (Weapon category only) — 'All' is the no-op
 * default.
 */
export const EQUIPMENT_RANGE_OPTIONS = [
    'All',
    'Melee',
    'Ranged'
];

/**
 * Property select vocabulary (Weapon category only) — 'All' is the no-op
 * default. Includes Special, carried by lance and net.
 */
export const EQUIPMENT_PROPERTY_OPTIONS = [
    'All',
    'Ammunition',
    'Finesse',
    'Heavy',
    'Light',
    'Loading',
    'Monk',
    'Reach',
    'Special',
    'Thrown',
    'Two-Handed',
    'Versatile'
];