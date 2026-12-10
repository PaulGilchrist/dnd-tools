/**
 * Pure helpers behind the generic field renderers in src/components/common/.
 *
 * These live outside the component files so that (a) they are unit-testable without mounting React
 * and (b) ESLint's `react-refresh/only-export-components` is satisfied — a component module may
 * only export components.
 */

/**
 * Decide whether a single field config should render for this source.
 *
 * Zeros are hidden by default: in this data a 0 almost always means "not yet gained"
 * (e.g. `extra_attacks: 0` on all 20 barbarian levels, `mystic_arcanum_level_9: 0` on 16 warlock
 * levels), and printing it is noise. A config may opt back in with `showZero: true`.
 *
 * @param {object} source
 * @param {object} config - { field, label, prefix, suffix, format, condition, showZero }
 * @returns {boolean}
 */
export function shouldRender(source, config) {
    if (!config || !config.field) return false;
    if (typeof config.condition === 'function' && !config.condition(source)) return false;

    const value = source ? source[config.field] : undefined;
    if (value === undefined || value === null) return false;
    if (!config.showZero && value === 0) return false;
    if (typeof value === 'string' && value.trim() === '') return false;
    if (Array.isArray(value) && value.length === 0) return false;
    if (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) return false;
    return true;
}

/**
 * Resolve the display value for a field, applying an optional formatter.
 * @param {object} source
 * @param {object} config
 * @returns {*}
 */
export function resolveValue(source, config) {
    const value = source ? source[config.field] : undefined;
    if (typeof config.format === 'function') {
        return config.format(value, source);
    }
    if (Array.isArray(value)) {
        return value.join(', ');
    }
    return value;
}

/**
 * Derive table columns from the union of row keys when the config does not declare them.
 * @param {Array<object>} rows
 * @param {Array} [declared]
 * @returns {Array<{key: string, header: string, html?: boolean}>}
 */
export function resolveColumns(rows, declared) {
    if (Array.isArray(declared) && declared.length > 0) {
        return declared;
    }
    const seen = [];
    rows.forEach((row) => {
        if (!row || typeof row !== 'object') return;
        Object.keys(row).forEach((key) => {
            if (!seen.includes(key)) seen.push(key);
        });
    });
    return seen.map((key) => ({ key, header: key }));
}

/**
 * Stable React key for a table row, without falling back to the array index.
 * Prefers the designated row-key column, then a join of every column, then the serialised row.
 * @param {object} row
 * @param {string} rowKey
 * @param {Array<{key: string}>} columns
 * @returns {string}
 */
export function rowKeyFor(row, rowKey, columns) {
    if (!row || typeof row !== 'object') return 'empty-row';
    const primary = row[rowKey];
    if (primary !== undefined && primary !== null && primary !== '') return String(primary);
    const combined = columns
        .map((column) => row[column.key])
        .filter((value) => value !== undefined && value !== null && value !== '')
        .join('|');
    return combined || JSON.stringify(row);
}
