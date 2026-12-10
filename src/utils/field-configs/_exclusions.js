/**
 * Global exclusions applied to every data file.
 *
 * An entry here carries an `exclude` reason, so the coverage report counts the paths it swallows
 * rather than hiding them. Anything deliberately not rendered must be declared in the relevant
 * per-domain config file with a written reason — the coverage test must never pass by omission.
 */
export const GLOBAL_EXCLUSIONS = [
    {
        path: '**.automation',
        exclude: 'machine-facing combat automation schema owned by dnd-campaign-suite; its content is already expressed in the description text',
    },
];

/**
 * Merge the global exclusions with a domain's own entries.
 *
 * Domain entries are placed FIRST so they win precedence: `checkCoverage` always picks the
 * longest (most specific) matching entry, and putting domains first also keeps array order
 * deterministic when two entries are equally specific.
 * @param {Array} domainConfigs
 * @returns {Array}
 */
export function withGlobalExclusions(domainConfigs = []) {
    return [...domainConfigs, ...GLOBAL_EXCLUSIONS];
}
