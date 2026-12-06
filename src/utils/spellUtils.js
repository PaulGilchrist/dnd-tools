/**
 * Spell utility functions for SpellCard
 * Pure utility functions for extracting spell data
 */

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
