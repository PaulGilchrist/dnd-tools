/**
 * Slugify a display name for use as a DOM id or URL param.
 *
 * Several data files have no stable `index`, so cards are keyed on their name instead. Sharing one
 * implementation keeps the id and the `?index=` param in agreement — comparing a raw name against a
 * hyphen-normalised param silently breaks deep links.
 */

/**
 * @param {string} value
 * @returns {string} '' when there is nothing to slugify
 */
export const slugify = (value) => {
    if (value === undefined || value === null || value === '') return '';
    return String(value)
        .trim()
        .toLowerCase()
        .replace(/['’]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
};

/**
 * Normalise a `?index=` URL param the same way `slugify` normalises a name, so the two compare
 * equal regardless of how the user typed it.
 *
 * @param {string} param
 * @returns {string}
 */
export const normaliseIndexParam = (param) => slugify(param);