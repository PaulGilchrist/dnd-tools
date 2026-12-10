/**
 * Value formatters for monster action data.
 *
 * Split out of monsterActionDetails.js so each module stays inside the `max-lines` limit and the
 * pure value helpers can be reused (MonsterRays needs `withRolledAverage`) without pulling in the
 * clause builder.
 */

/** Title-case a token, turning `_` / `-` into spaces. */
export const asLabel = (value) => {
    if (value === undefined || value === null || value === '') return '';
    const text = String(value).replace(/[_-]+/g, ' ').trim();
    if (!text) return '';
    return text.charAt(0).toUpperCase() + text.slice(1);
};

/**
 * Evaluate a dice expression the way a printed stat block does: "4 (1d4 + 2)".
 *
 * The average is `(count * (faces + 1)) / 2` floored, then the modifier added. Verified against the
 * data: this reproduces the number inside the parentheses in 1009 of the 1013 monster descriptions
 * that carry a `damage_dice_primary` (the four exceptions are upstream errors, e.g. zmey-gorynych's
 * Claw). Returns the bare expression when there is nothing to average.
 *
 * @param {string} dice - e.g. "1d4 + 2" or "3d4"
 * @param {number} [modifier] - applied when the dice string carries no modifier of its own
 * @returns {string}
 */
export const withRolledAverage = (dice, modifier) => {
    if (!dice) return '';
    const text = String(dice).trim();

    const match = text.match(/^(\d*)d(\d+)\s*(?:([+-])\s*(\d+))?$/);
    if (!match) return text;

    const count = match[1] === '' ? 1 : Number(match[1]);
    const faces = Number(match[2]);
    const hasInlineModifier = match[4] !== undefined;
    // No modifier argument and no inline modifier → print the plain average, e.g. "7 (2d6)".
    const hasModifier = hasInlineModifier
        || (modifier !== undefined && modifier !== null && modifier !== '' && Number.isFinite(Number(modifier)) && Number(modifier) !== 0);
    const modifierValue = hasInlineModifier
        ? (match[3] === '-' ? -Number(match[4]) : Number(match[4]))
        : (hasModifier ? Number(modifier) : 0);

    const average = Math.floor((count * (faces + 1)) / 2) + modifierValue;
    const expression = hasModifier
        ? (hasInlineModifier
            ? text
            : `${text} ${modifierValue < 0 ? '-' : '+'} ${Math.abs(modifierValue)}`)
        : text;

    return `${average} (${expression})`;
};

/**
 * True when the action's own description already states this value.
 * @param {string} description
 * @param {*} value
 * @returns {boolean}
 */
export const isAlreadyDescribed = (description, value) => {
    if (!description || value === undefined || value === null || value === '') return false;
    return String(description).includes(String(value));
};

/**
 * Render a `{ dice, modifier, damage_type, condition }` conditional-damage object.
 * @param {object} conditional
 * @returns {string}
 */
export const formatConditionalDamage = (conditional) => {
    if (!conditional || typeof conditional !== 'object') return '';
    const { dice, modifier, damage_type: damageType, condition } = conditional;
    if (!dice && !damageType) return '';
    const amount = withRolledAverage(dice, modifier);
    const type = damageType ? ` ${String(damageType).toLowerCase()}` : '';
    const clause = `or ${amount}${type} damage`;
    return condition ? `${clause} if it ${condition}` : clause;
};

/**
 * Render a `usage` value. Both shapes exist in the data: a bare string ("2/Day") and an object
 * `{ type, times, dice, min_value, rest_types }`.
 * @param {*} usage
 * @returns {string}
 */
export const formatUsage = (usage) => {
    if (!usage) return '';
    if (typeof usage === 'string') return usage;
    if (typeof usage !== 'object') return String(usage);

    if (usage.type === 'recharge on roll' && usage.min_value !== undefined) {
        return `Recharge ${usage.min_value}-6`;
    }
    if (usage.times !== undefined) {
        const per = usage.rest_types && usage.rest_types.length > 0
            ? usage.rest_types.map((type) => asLabel(type)).join('/')
            : 'Day';
        return `${usage.times}/${per}`;
    }
    return asLabel(usage.type || '');
};

