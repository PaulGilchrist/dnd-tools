/**
 * Pure formatting helpers shared by the generic field renderers.
 *
 * These exist so that config-driven components (see src/components/common/FieldInfo.jsx) can
 * describe *how* a value should read without each component re-implementing the same string
 * surgery. Every function here is total: it never throws and returns '' for absent input.
 */

/**
 * Render a die size as "d6".
 * @param {number|string} value
 * @returns {string}
 */
export const asDie = (value) => {
    if (value === undefined || value === null || value === '') return '';
    const text = String(value);
    return text.startsWith('d') || text.startsWith('D') ? text : `d${text}`;
};

/**
 * Render a dice pair as "2d6".
 * Accepts the two shapes the data actually uses:
 *   { dice_count, dice_value }  (5e class_specific.martial_arts / sneak_attack)
 *   { energy_die_num, energy_die_type }  (2024 class_levels.energy)
 * @param {object} source
 * @param {string} [countKey]
 * @param {string} [valueKey]
 * @returns {string}
 */
export const asDicePair = (source, countKey = 'dice_count', valueKey = 'dice_value') => {
    if (!source) return '';
    const count = source[countKey];
    const value = source[valueKey];
    // Totality contract (see file header): a die size is mandatory — a count with no die
    // size is malformed notation ("2d") and renders '' (tidy-up item 15/22, run1#218).
    // A die size with no count stays valid: bare "d6" is standard D&D shorthand for "1d6".
    if (value === undefined || value === null) return '';
    return `${count ?? ''}d${value}`;
};

/** Matches a trailing unit so we never print "10 ft. ft.". */
const TRAILING_UNIT = /(ft|feet|foot|m|meters?|miles?|mi)\.?$/i;

/**
 * Render a distance as "10 ft.".
 * @param {number|string} value
 * @param {string} [unit]
 * @returns {string}
 */
export const asFeet = (value, unit = 'ft.') => {
    if (value === undefined || value === null || value === '') return '';
    const text = String(value);
    return TRAILING_UNIT.test(text) ? text : `${text} ${unit}`;
};

/**
 * Prefix a number with "+" when it is positive, leaving negatives and non-numbers alone.
 * Strings are passed through untouched so prose values ("Dexterity modifier …") are not mangled.
 * @param {number|string} value
 * @returns {string}
 */
export const asPlus = (value) => {
    if (value === undefined || value === null || value === '') return '';
    if (typeof value !== 'number') return String(value);
    return value > 0 ? `+${value}` : String(value);
};

/**
 * Pluralise a count: 1 -> "1 use", 2 -> "2 uses".
 * @param {number} count
 * @param {string} singular
 * @param {string} [plural]
 * @returns {string}
 */
export const asUses = (count, singular, plural) => {
    if (count === undefined || count === null || count === '') return '';
    const suffix = plural || `${singular}s`;
    return `${count} ${count === 1 ? singular : suffix}`;
};

/**
 * Turn a machine token into readable prose: "skill_check" -> "Skill check".
 * Unknown tokens are returned title-cased rather than dropped.
 * @param {string} value
 * @returns {string}
 */
export const asLabel = (value) => {
    if (value === undefined || value === null || value === '') return '';
    const text = String(value).replace(/[_-]+/g, ' ').trim();
    if (!text) return '';
    return text.charAt(0).toUpperCase() + text.slice(1);
};

/**
 * Render a range that may be a bare number or { normal, long }.
 * @param {number|object} value
 * @returns {string}
 */
export const asRange = (value) => {
    if (value === undefined || value === null || value === '') return '';
    if (typeof value === 'object') {
        const { normal, long } = value;
        if (normal !== undefined && long !== undefined) return `${normal}/${long} ft.`;
        if (normal !== undefined) return asFeet(normal);
        if (long !== undefined) return asFeet(long);
        return '';
    }
    return asFeet(value);
};

/**
 * Join a list with ", " — reuses the app's existing helper so output matches everywhere else.
 * @param {Array} list
 * @returns {string}
 */
export const asList = (list) => {
    if (!Array.isArray(list) || list.length === 0) return '';
    return list.join(', ');
};

/**
 * True when a value should be treated as "nothing to show".
 * Used by the renderers so a legitimate 0 is not hidden by a falsy check, while '' / null /
 * undefined / [] are.
 * @param {*} value
 * @returns {boolean}
 */
export const hasValue = (value) => {
    if (value === undefined || value === null) return false;
    if (typeof value === 'string') return value.trim() !== '';
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === 'object') return Object.keys(value).length > 0;
    return true;
};
