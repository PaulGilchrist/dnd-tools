/**
 * Data-coverage checking.
 *
 * Answers one question mechanically: "is every field in this JSON file reachable in the UI, or
 * explicitly declared out of scope?"
 *
 * Path convention
 * ---------------
 * A path is a dot-separated list of property names, starting at the top level of the file.
 * Array indices are *transparent* — `class_levels[0].level` and `class_levels.level` are the same
 * path, `class_levels.level`. This keeps registry entries short and stable no matter how many
 * entries a file has.
 *
 * Matching
 * --------
 * A registry entry covers a data path when the entry is a **prefix** of it at segment boundaries.
 * Declaring `damage.damage_at_character_level` therefore covers that object and everything nested
 * inside it, which is exactly what a renderer does: it renders the block, children included.
 *
 * A registry entry whose path begins with `**` matches at any depth, so `**.automation` excludes
 * automation blocks wherever they appear without listing every parent.
 */

const ANY_DEPTH = '**';

/**
 * Split a registry path into segments, dropping empties and any `[]` array marker.
 * `class_levels[].features[].name` and `class_levels.features.name` are the same path.
 * @param {string} path
 * @returns {string[]}
 */
export function normalizePath(path) {
    return String(path)
        .split('.')
        .map((segment) => segment.trim().replace(/\[\]$/, ''))
        .filter((segment) => segment !== '');
}

/**
 * Collect every property path present in a data structure.
 * Arrays are transparent; object keys are kept verbatim (including numeric-looking keys such as
 * the "1".."9" slots in `upcast_at_slot_level`).
 * @param {*} data
 * @returns {string[]} sorted, de-duplicated
 */
export function collectDataPaths(data) {
    const paths = new Set();

    const walk = (node, ancestors) => {
        if (Array.isArray(node)) {
            node.forEach((item) => walk(item, ancestors));
            return;
        }
        if (node && typeof node === 'object') {
            Object.entries(node).forEach(([key, value]) => {
                const next = [...ancestors, key];
                paths.add(next.join('.'));
                walk(value, next);
            });
        }
    };

    walk(data, []);
    return [...paths].sort();
}

/**
 * Does `configSegments` cover `dataSegments`?
 * @param {string[]} dataSegments
 * @param {string[]} configSegments
 * @returns {boolean}
 */
function covers(dataSegments, configSegments) {
    if (configSegments[0] === ANY_DEPTH) {
        const rest = configSegments.slice(1);
        if (rest.length === 0) return false;
        for (let i = 0; i + rest.length <= dataSegments.length; i += 1) {
            if (rest.every((segment, offset) => segment === dataSegments[i + offset])) {
                return true;
            }
        }
        return false;
    }

    if (configSegments.length > dataSegments.length) return false;
    return configSegments.every((segment, index) => segment === dataSegments[index]);
}

/**
 * How precisely an entry pins a position: every segment except a leading `**` wildcard.
 * `**.automation` → 1, `b.c.automation` → 3.
 * @param {string[]} segments
 * @returns {number}
 */
function literalCount(segments) {
    return segments.filter((segment) => segment !== ANY_DEPTH).length;
}

/**
 * Pick the best-matching entry from a list: longest literal path first, declaration order as the
 * tie-break.
 * @param {Array<{config: object, segments: string[]}>} list
 * @param {string[]} dataSegments
 * @returns {object|undefined}
 */
function bestMatch(list, dataSegments) {
    return list
        .filter((entry) => covers(dataSegments, entry.segments))
        .sort((a, b) => literalCount(b.segments) - literalCount(a.segments))[0];
}

/**
 * Check a data file against a list of registry entries.
 *
 * Precedence: an entry carrying `exclude` wins over a plain renderer entry when both cover the
 * same path. That matters because a broad renderer declaration (say `b.c`) would otherwise swallow
 * a nested automation block that `**.automation` is meant to exclude. Exclusions are compared
 * against exclusions, renderers against renderers.
 *
 * @param {*} data - parsed JSON
 * @param {Array<{path: string, exclude?: string}>} configs - registry entries
 * @returns {{ dataPaths: string[], unaccounted: string[], stale: string[], excludedCount: number }}
 *   `unaccounted`     — data paths with no registry entry (these are the gaps)
 *   `stale`           — registry entries that match nothing (upstream renamed or removed a field)
 *   `excludedCount`   — how many data paths are covered by an entry carrying `exclude`
 */
export function checkCoverage(data, configs = []) {
    const dataPaths = collectDataPaths(data);
    const normalized = configs
        .filter((config) => config && config.path)
        .map((config) => ({ config, segments: normalizePath(config.path) }))
        .filter((entry) => entry.segments.length > 0);

    const exclusions = normalized.filter((entry) => entry.config.exclude);
    const renderers = normalized.filter((entry) => !entry.config.exclude);

    const unaccounted = [];
    const stale = [];
    let excludedCount = 0;

    dataPaths.forEach((dataPath) => {
        const segments = dataPath.split('.');
        if (bestMatch(exclusions, segments)) {
            excludedCount += 1;
            return;
        }
        if (!bestMatch(renderers, segments)) {
            unaccounted.push(dataPath);
        }
    });

    normalized.forEach((entry) => {
        // Any-depth entries (`**.automation`) are global policy, not per-file declarations —
        // a file with no automation block is not "stale", it is simply clean.
        if (entry.segments[0] === ANY_DEPTH) return;
        const covered = dataPaths.some((dataPath) => covers(dataPath.split('.'), entry.segments));
        if (!covered) {
            stale.push(entry.config.path);
        }
    });

    return { dataPaths, unaccounted, stale, excludedCount };
}

/**
 * Human-readable report, one line per problem.
 * @param {string} label - file name for the header
 * @param {{ dataPaths: string[], unaccounted: string[], stale: string[], excludedCount: number }} result
 * @returns {string}
 */
export function formatCoverageReport(label, result) {
    const lines = [];
    lines.push(`${label}`);
    lines.push(`  data paths      : ${result.dataPaths.length}`);
    lines.push(`  excluded paths  : ${result.excludedCount}`);
    lines.push(`  unaccounted     : ${result.unaccounted.length}`);
    lines.push(`  stale entries   : ${result.stale.length}`);

    if (result.unaccounted.length > 0) {
        lines.push('');
        lines.push('  UNACCOUNTED (not rendered, not excluded):');
        result.unaccounted.forEach((path) => lines.push(`    - ${path}`));
    }

    if (result.stale.length > 0) {
        lines.push('');
        lines.push('  STALE (registry entry matches no data — upstream may have changed):');
        result.stale.forEach((path) => lines.push(`    - ${path}`));
    }

    return lines.join('\n');
}
