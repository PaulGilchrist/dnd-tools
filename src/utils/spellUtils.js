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
