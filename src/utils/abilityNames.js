/**
 * Ability-score name normalisation.
 *
 * The data spells abilities at least four ways — `STR`, `str`, `Strength`, `strength` — and
 * monsters.json even mixes two of them within a single monster. Three components used to carry
 * their own copy of this map; it lives here now so a new spelling is fixed in one place.
 */

/** Upper-case abbreviation → full name. */
const ABBREVIATIONS = {
    STR: 'Strength',
    DEX: 'Dexterity',
    CON: 'Constitution',
    INT: 'Intelligence',
    WIS: 'Wisdom',
    CHA: 'Charisma',
};

/**
 * Normalise any ability spelling to its full name.
 *
 * Unknown tokens are returned title-cased rather than dropped, so a new upstream spelling still
 * reaches the screen instead of rendering blank.
 *
 * @param {string} value - e.g. "STR", "str", "Wisdom", "wisdom"
 * @returns {string} e.g. "Strength"
 */
export const fullAbilityName = (value) => {
    if (value === undefined || value === null || value === '') return '';
    const text = String(value).trim();
    if (!text) return '';

    const upper = text.toUpperCase();
    if (ABBREVIATIONS[upper]) return ABBREVIATIONS[upper];

    // "strength" / "STRENGTH" → "Strength"
    return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
};

/**
 * Normalise any ability spelling to its upper-case abbreviation (`STR`).
 * @param {string} value
 * @returns {string}
 */
export const abilityAbbreviation = (value) => {
    if (value === undefined || value === null || value === '') return '';
    const text = String(value).trim();
    if (!text) return '';

    const full = fullAbilityName(text);
    const match = Object.entries(ABBREVIATIONS).find(([, name]) => name === full);
    return match ? match[0] : text.toUpperCase();
};

/**
 * Canonical display order for the six abilities.
 */
export const ABILITY_ORDER = ['str', 'dex', 'con', 'int', 'wis', 'cha'];