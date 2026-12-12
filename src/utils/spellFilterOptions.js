// Shared enum vocabulary for the spells lane's select-backed filter axes
// (casting time, class, status). ONE source of truth consumed by BOTH:
//   - the form (src/components/common/SpellFilter.jsx) renders these options, and
//   - the URL boundary (src/utils/filterUrl.js paramsToFilter) clamps loaded
//     params to these values.
// The two consumers cannot drift: an option present in the form is automatically
// a valid URL param, and a bogus URL value can never produce a filter state the
// controlled <select> cannot represent (the select would otherwise fall back to
// its first option "All" while the effective filter diverges — the
// bug-spells-enum-filter-params-unvalidated class). Mirrors the shared-vocabulary
// pattern bookmarkedFilter.js establishes for the Bookmarked axis.
//
// All three axes use value === label (unlike Bookmarked, whose 'true'/'false'
// values carry distinct display labels), so each vocabulary is a plain array of
// strings and the form renders <option value={v}>{v}</option>.

/**
 * Casting-time select vocabulary — matches filterSpells' castingTime cases
 * (useSpellFilter.js). 'All' is the no-op default.
 */
export const CASTING_TIME_OPTIONS = [
    'All',
    'Action',
    'Bonus Action',
    'Non-Ritual, Long Cast Time',
    'Reaction',
    'Ritual'
];

/**
 * Class select vocabulary — the core spellcasting classes the filter form
 * offers. 'All' is the no-op default.
 */
export const CLASS_OPTIONS = [
    'All',
    'Bard',
    'Cleric',
    'Druid',
    'Paladin',
    'Ranger',
    'Sorcerer',
    'Warlock',
    'Wizard'
];

/**
 * Status select vocabulary — matches filterSpells' status branches
 * (useSpellFilter.js). There is no bare "Prepared" / "Unprepared" option.
 * 'All' is the no-op default.
 */
export const STATUS_OPTIONS = [
    'All',
    'Known',
    'Prepared or Known Ritual'
];