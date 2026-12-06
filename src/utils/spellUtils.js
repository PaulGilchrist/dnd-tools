/**
 * Spell utility functions for SpellCard
 * Pure utility functions for extracting spell data
 */
import { asLabel } from './fieldFormatters';

/**
 * Get comma-separated classes string from spell data
 */
export const getClasses = (spell) => {
    if (!spell?.classes || spell.classes.length === 0) {
        return '';
    }
    return spell.classes.join(', ');
};

/**
 * Convert a spell level number to display text (e.g., "Cantrip", "1st-level")
 */
export const getLevelText = (level) => {
    switch (level) {
        case 0:
            return 'Cantrip';
        case 1:
            return '1st-level';
        case 2:
            return '2nd-level';
        case 3:
            return '3rd-level';
        default:
            return level + 'th-level';
    }
};

/**
 * Map a spell level number to a colour tier for the category badge.
 * Tiers align with campaign-suite's spell-level tokens:
 * cantrip (0), low (1-4), mid (5-7), high (8-9).
 */
export const getSpellLevelTier = (level) => {
    if (level === 0) {
        return 'cantrip';
    }
    if (level <= 4) {
        return 'low';
    }
    if (level <= 7) {
        return 'mid';
    }
    return 'high';
};

/** Display order for the 2024 Circle of the Land `landType` values. */
export const LAND_TYPE_ORDER = ['arid', 'polar', 'temperate', 'tropical'];

/**
 * Group Circle of the Land spells by `landType` so the spell list reads as four labelled
 * sub-lists instead of one flat grid. Groups follow LAND_TYPE_ORDER; any landType value outside
 * that order is appended alphabetically; spells without a landType go to a trailing "Other".
 *
 * @param {Array<{name: string, level: number, landType?: string}>} spells
 * @returns {Array<{landType: string|null, label: string, spells: Array}>}
 */
export const groupSpellsByLandType = (spells) => {
    if (!Array.isArray(spells) || spells.length === 0) return [];

    const withLand = spells.filter((spell) => spell && spell.landType);
    const without = spells.filter((spell) => spell && !spell.landType);

    const groups = [];
    const seen = new Set();

    LAND_TYPE_ORDER.forEach((landType) => {
        const bucket = withLand.filter((spell) => spell.landType === landType);
        if (bucket.length > 0) {
            seen.add(landType);
            groups.push({ landType, label: asLabel(landType), spells: bucket });
        }
    });

    withLand
        .map((spell) => spell.landType)
        .filter((landType, index, all) => !seen.has(landType) && all.indexOf(landType) === index)
        .sort()
        .forEach((landType) => {
            groups.push({
                landType,
                label: asLabel(landType),
                spells: withLand.filter((spell) => spell.landType === landType),
            });
        });

    if (without.length > 0) {
        groups.push({ landType: null, label: 'Other', spells: without });
    }

    return groups;
};

/**
 * Format an area-of-effect for display.
 *
 * The two rule versions use different shapes:
 *   5e   { type: 'cube', size: 20 }              → "20-foot cube"
 *   2024 { shape: 'sphere', size: '5-foot-radius' } → "5-foot-radius sphere"
 *
 * The 2024 `size` is already a formatted string and sometimes already contains the shape word
 * ("20-foot Cube", "1 mile square"), so it is not appended twice. Bug A3: SpellDetails used to
 * render `${size} foot ${type}` for both, which produced "5-foot-radius foot" on every 2024 spell.
 *
 * @param {object} areaOfEffect
 * @returns {string} '' when there is nothing to show
 */
export const formatAreaOfEffect = (areaOfEffect) => {
    if (!areaOfEffect || typeof areaOfEffect !== 'object') return '';

    // 5e shape: a numeric size plus a separate type.
    if (areaOfEffect.type !== undefined && typeof areaOfEffect.size === 'number') {
        return `${areaOfEffect.size}-foot ${String(areaOfEffect.type).toLowerCase()}`;
    }

    // 2024 shape: an already-formatted size string plus a shape.
    const shape = areaOfEffect.shape ? String(areaOfEffect.shape).toLowerCase() : '';
    const size = areaOfEffect.size !== undefined && areaOfEffect.size !== null
        ? String(areaOfEffect.size)
        : '';

    if (!size && !shape) return '';
    if (!size) return asLabel(shape);
    if (!shape) return size;
    // Avoid "20-foot Cube cube".
    if (size.toLowerCase().includes(shape)) return size;
    return `${size} ${shape}`;
};

/** Ordinal suffix for a slot/character level: 2 → "2nd". */
export const ordinalLevel = (level) => {
    const n = Number(level);
    if (!Number.isInteger(n)) return String(level);
    const remainder = n % 10;
    const teen = n % 100;
    if (teen >= 11 && teen <= 13) return `${n}th`;
    if (remainder === 1) return `${n}st`;
    if (remainder === 2) return `${n}nd`;
    if (remainder === 3) return `${n}rd`;
    return `${n}th`;
};

/**
 * Render a `{ "2": "5", "3": "10", … }` scaling map as an inline list, lowest level first.
 *
 * Used for `heal_at_slot_level`, `upcast_at_slot_level` and `damage_at_character_level`. Numeric
 * keys are sorted numerically so "10" does not sort before "2".
 *
 * Consecutive levels sharing a value collapse into a range: Magic Missile's
 * `damage_at_slot_level` is `1d4 + 1` at all nine levels, and printing it nine times is noise.
 *
 * @param {object} map
 * @param {object} [options]
 * @param {string} [options.unit] - word for the key, e.g. "level"
 * @param {string} [options.separator]
 * @returns {string} '' when the map is empty
 */
export const formatScalingMap = (map, options = {}) => {
    if (!map || typeof map !== 'object' || Array.isArray(map)) return '';

    const { unit = 'level', separator = ', ' } = options;
    const entries = Object.entries(map)
        .filter(([, value]) => value !== undefined && value !== null && value !== '')
        .sort(([a], [b]) => Number(a) - Number(b));

    if (entries.length === 0) return '';

    // Collapse runs of identical values: [2,3] with the same value → "2nd-3rd level".
    const runs = [];
    entries.forEach(([key, value]) => {
        const last = runs[runs.length - 1];
        if (last && last.value === value && Number(key) === last.end + 1) {
            last.end = Number(key);
            return;
        }
        runs.push({ value, start: Number(key), end: Number(key) });
    });

    return runs.map((run) => {
        const levels = run.start === run.end
            ? ordinalLevel(run.start)
            : `${ordinalLevel(run.start)}-${ordinalLevel(run.end)}`;
        return `${run.value} (${levels} ${unit})`;
    }).join(separator);
};

/**
 * Render one status effect.
 *
 * 5e stores plain strings ("Charmed", and a lowercase "charmed" on Friends). 2024 stores mostly
 * strings but seven spells use objects carrying engine tokens (`{ effect: 'speed_halved' }`,
 * `{ condition: 'slow', effect: 'speed_halved' }`, `{ effect: 'ac_penalty', value: -2 }`, …).
 * There is no prose for those tokens, so an object renders as labelled key/value pairs rather than
 * being guessed at; the casing and shape inconsistency is flagged upstream.
 *
 * @param {*} statusEffect
 * @returns {string} '' when there is nothing to show
 */
export const formatStatusEffect = (statusEffect) => {
    if (statusEffect === undefined || statusEffect === null || statusEffect === '') return '';

    if (typeof statusEffect === 'string') return asLabel(statusEffect);
    if (typeof statusEffect === 'number') return String(statusEffect);

    if (typeof statusEffect === 'object') {
        return Object.entries(statusEffect)
            .filter(([, value]) => value !== undefined && value !== null && value !== '')
            // NB numbers bypass asLabel: it replaces `-` with a space, so -2 would lose its sign.
            .map(([key, value]) => `${asLabel(key)}: ${typeof value === 'number' ? value : asLabel(value)}`)
            .join(', ');
    }

    return String(statusEffect);
};

/** The cantrip scaling breakpoints D&D uses: character levels 1, 5, 11 and 17. */
export const CANTRIP_LEVEL_KEYS = [0, 5, 11, 17];

/**
 * True when a `damage_at_slot_level` map is really *character-level* scaling.
 *
 * 18 of the 2024 cantrips store their 1/5/11/17 scaling under the slot-level key, using `0` for the
 * base. Rendering that as "At Higher Levels: 1d10 (0th level)" is wrong twice over — a cantrip has
 * no 0th level, and the scaling is not slot-driven. The data is flagged upstream; this keeps the
 * card readable in the meantime.
 *
 * @param {object} map
 * @returns {boolean}
 */
export const isCharacterLevelMap = (map) => {
    if (!map || typeof map !== 'object' || Array.isArray(map)) return false;
    const keys = Object.keys(map).map(Number).sort((a, b) => a - b);
    if (keys.length === 0) return false;
    // A leading 0 is the tell: slot levels start at 1.
    return keys[0] === 0;
};

/**
 * Render a character-level scaling map, mapping the data's `0` key to "1st".
 * @param {object} map
 * @returns {string}
 */
export const formatCharacterLevelMap = (map) => {
    if (!map || typeof map !== 'object') return '';
    const shifted = Object.entries(map).reduce((acc, [key, value]) => {
        const n = Number(key);
        acc[String(n === 0 ? 1 : n)] = value;
        return acc;
    }, {});
    return formatScalingMap(shifted, { unit: 'character level' });
};
