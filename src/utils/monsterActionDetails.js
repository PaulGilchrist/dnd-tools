import { asLabel, withRolledAverage, isAlreadyDescribed, formatConditionalDamage, formatUsage } from './monsterActionFormat';

/**
 * Pure logic for turning a structured monster action into readable stat-block clauses.
 *
 * Why this exists: monsters.json carries each attack twice — once as human prose in `description`
 * and once as machine-readable fields (`damage_dice_primary`, `reach`, `dc_success`, …). Rendering
 * both verbatim duplicates most of the text, so a clause is only emitted when the description does
 * not already state it. `isAlreadyDescribed` is deliberately a plain substring test: it is
 * deterministic, cheap and unit-testable, and a false "already described" only ever *removes*
 * redundant text.
 *
 * Keys this module does not recognise are left for MonsterGenericFields to render, so a field
 * upstream adds is never silently dropped.
 */

/** Action keys this module knows how to phrase. Everything else goes to the generic renderer. */
export const KNOWN_ACTION_KEYS = new Set([
    'name',
    'description',
    'recharge',
    'attack_bonus',
    'damage_dice_primary',
    'damage_type_primary',
    'damage_dice_secondary',
    'damage_type_secondary',
    'damage_dice_two_handed',
    'damage_dice_ranged',
    'flat_damage_secondary',
    // bonus_actions uses a different damage vocabulary from actions.
    'damage',
    'damage_bonus',
    'damage_dice',
    'reach',
    'range',
    'save_dc',
    'save_type',
    'save_effect',
    'dc_success',
    'escape_dc',
    'hit_conditions',
    'secondary_condition',
    'conditional_damage',
    'usage',
    'uses',
    'maxUses',
    'spell_save_dc',
    'spell_attack_bonus',
    'spellcasting_ability',
    'duration',
    'trigger',
    'delegates_to',
    'rays',
    'zone',
    'variants',
    'roar_stages',
]);

/**
 * Build the ordered list of clauses for one action.
 *
 * @param {object} action - a normalised action (automation already stripped)
 * @param {object} [options]
 * @param {boolean} [options.skipDescribed] - suppress clauses the description already states
 * @returns {Array<{key: string, text: string}>}
 */
export function buildActionClauses(action, options = {}) {
    const { skipDescribed = true } = options;
    if (!action || typeof action !== 'object') return [];

    const description = action.description || '';
    const clauses = [];
    const push = (key, text) => {
        if (!text) return;
        if (skipDescribed && isAlreadyDescribed(description, text)) return;
        clauses.push({ key, text });
    };

    // Attack line: "+4 to hit, reach 5 ft., range 60/120 ft."
    const attackParts = [];
    if (action.attack_bonus !== undefined && action.attack_bonus !== null) {
        const sign = Number(action.attack_bonus) >= 0 ? '+' : '';
        attackParts.push(`${sign}${action.attack_bonus} to hit`);
    }
    if (action.reach) attackParts.push(`reach ${action.reach}`);
    if (action.range) attackParts.push(`range ${action.range}`);
    push('attack', attackParts.length > 0 ? attackParts.join(', ') : '');

    // Damage line: "4 (1d4 + 2) slashing damage". A secondary clause only makes sense once a
    // primary exists — "Hit: and 1d4 poison damage" is not readable.
    const damageParts = [];
    const hasPrimary = Boolean(action.damage_dice_primary || action.damage_type_primary);
    if (hasPrimary) {
        damageParts.push(`${withRolledAverage(action.damage_dice_primary)}${action.damage_type_primary ? ` ${String(action.damage_type_primary).toLowerCase()}` : ''} damage`);
    }
    if (action.damage_dice_secondary || action.damage_type_secondary) {
        const secondary = `${withRolledAverage(action.damage_dice_secondary)}${action.damage_type_secondary ? ` ${String(action.damage_type_secondary).toLowerCase()}` : ''} damage`;
        damageParts.push(hasPrimary ? `and ${secondary}` : secondary);
    }
    if (action.damage_dice_two_handed) {
        damageParts.push(`two-handed ${action.damage_dice_two_handed}`);
    }
    if (action.damage_dice_ranged) {
        damageParts.push(`ranged ${action.damage_dice_ranged}`);
    }
    if (action.flat_damage_secondary) {
        damageParts.push(`and ${action.flat_damage_secondary} extra damage`);
    }
    // bonus_actions uses `damage` (a finished string) / `damage_dice` / `damage_bonus` instead of
    // the `_primary` / `_secondary` vocabulary.
    if (action.damage) {
        damageParts.push(String(action.damage));
    }
    if (action.damage_dice && !action.damage) {
        damageParts.push(`${withRolledAverage(action.damage_dice)} damage`);
    }
    if (action.damage_bonus) {
        damageParts.push(`plus ${action.damage_bonus} bonus damage`);
    }
    push('damage', damageParts.length > 0 ? `Hit: ${damageParts.join(', ')}` : '');

    if (action.conditional_damage) {
        push('conditional_damage', formatConditionalDamage(action.conditional_damage));
    }

    // Saving throw: "DC 15 Dexterity saving throw"
    if (action.save_dc !== undefined && action.save_dc !== null) {
        push('save', `DC ${action.save_dc}${action.save_type ? ` ${action.save_type}` : ''} saving throw`);
    }
    if (action.dc_success && action.dc_success !== 'none') {
        push('dc_success', `Success: ${asLabel(action.dc_success)}`);
    }
    if (action.save_effect) {
        push('save_effect', action.save_effect);
    }

    if (action.escape_dc !== undefined && action.escape_dc !== null) {
        push('escape_dc', `Escape DC ${action.escape_dc}`);
    }

    const hitConditions = Array.isArray(action.hit_conditions) ? action.hit_conditions : [];
    if (hitConditions.length > 0 || action.secondary_condition) {
        const conditions = [...hitConditions];
        if (action.secondary_condition) conditions.push(action.secondary_condition);
        push('hit_conditions', `On hit: the target has the ${conditions.map(asLabel).join(' and ')} condition`);
    }

    if (action.spell_save_dc !== undefined && action.spell_save_dc !== null) {
        push('spell_save_dc', `Spell save DC ${action.spell_save_dc}`);
    }
    if (action.spell_attack_bonus !== undefined && action.spell_attack_bonus !== null) {
        const sign = Number(action.spell_attack_bonus) >= 0 ? '+' : '';
        push('spell_attack_bonus', `Spell attack: +${sign}${action.spell_attack_bonus}`);
    }
    if (action.spellcasting_ability) {
        push('spellcasting_ability', `Spellcasting ability: ${action.spellcasting_ability}`);
    }
    if (action.duration) {
        push('duration', `Duration: ${action.duration}`);
    }

    // 93 legendary actions delegate to a named action — high volume, worth an explicit clause.
    if (action.delegates_to) {
        push('delegates_to', `Delegates to ${action.delegates_to}`);
    }

    if (action.trigger) {
        push('trigger', action.trigger);
    }

    // `usage` and `recharge` are deliberately NOT clauses here — UsageBadge owns them (in
    // MonsterActions AND MonsterReactions), and rendering both duplicated the badge. `uses` /
    // `maxUses` have no badge, so they stay — UNLESS `usage` is present: `usage` holds the
    // human-readable printed form ("At Will") while `uses` holds the machine count (999 being its
    // at-will sentinel), so emitting both would put the raw sentinel on the page.
    if (!formatUsage(action.usage)) {
        if (action.uses !== undefined && action.uses !== null) {
            push('uses', `Uses: ${action.uses}`);
        } else if (action.maxUses !== undefined && action.maxUses !== null) {
            push('maxUses', `Uses: ${action.maxUses}`);
        }
    }

    return clauses;
}

/**
 * Action keys that carry a structured sub-object/array worth its own renderer rather than a
 * key/value dump. Listed so MonsterGenericFields can skip them.
 */
export const STRUCTURED_ACTION_KEYS = new Set(['rays', 'zone', 'variants', 'roar_stages']);

/**
 * Action keys MonsterGenericFields should render, i.e. everything the dedicated renderers do
 * not handle.
 *
 * The camelCase aliases the adapter injects (`attackBonus`, `saveDc`, …) are skipped: they duplicate
 * the snake_case originals already handled above, and rendering them put a bare number on the page.
 *
 * @param {object} action
 * @returns {Array<{key: string, value: *}>}
 */
const ADAPTER_ALIASES = new Set(['attackBonus', 'saveDc', 'saveType', 'saveEffect', 'renderDescription']);

export function unknownActionFields(action) {
    if (!action || typeof action !== 'object') return [];
    return Object.entries(action)
        .filter(([key, value]) => !KNOWN_ACTION_KEYS.has(key)
            && !STRUCTURED_ACTION_KEYS.has(key)
            && !ADAPTER_ALIASES.has(key)
            // `renderDescription` is a function the adapter attaches, not data — rendering it put
            // the source text "() => renderHtmlContent(...)" on the page.
            && typeof value !== 'function'
            && value !== undefined
            && value !== null
            && value !== ''
            && !(Array.isArray(value) && value.length === 0))
        .map(([key, value]) => ({ key, value }));
}