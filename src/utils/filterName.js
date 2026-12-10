// Shared name-filter length boundary for the four filter forms (spells,
// monsters, equipment, magic items). Every form validates with "Name should
// be less than 50 characters" (alert at length >= 50), so the longest valid
// name is MAX_NAME_LENGTH chars: inputs carry maxLength={MAX_NAME_LENGTH} so
// typing can never produce an invalid value, and every untrusted load path
// (URL ?name= params via paramsToFilter, persisted filters via the lane's
// load function) clamps to it — the alert stays as defense-in-depth for
// values that bypass both paths.

/**
 * Longest name a filter input accepts — one below the validation bound
 * (the alert fires at length >= 50, i.e. > MAX_NAME_LENGTH).
 */
export const MAX_NAME_LENGTH = 49;

/**
 * Clamp a name-filter value to the shared boundary. Non-strings pass through
 * untouched — sanitizeFilter's type repair owns wrong-typed saved values.
 *
 * @param {*} value - the name value from a URL param, storage, or the input
 * @returns {*} the value truncated to MAX_NAME_LENGTH chars, or unchanged
 */
export function clampFilterName(value) {
    return typeof value === 'string' && value.length > MAX_NAME_LENGTH
        ? value.slice(0, MAX_NAME_LENGTH)
        : value;
}