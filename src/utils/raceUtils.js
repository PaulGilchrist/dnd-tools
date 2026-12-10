/**
 * Race utility functions
 * Pure utility functions for extracting race data
 */
import { slugify } from './slug';

/**
 * Slugify a race name for use as a DOM id.
 *
 * `2024/races.json` has no `index` on any race (0 of 10), so `RaceItem2024` cannot key cards on one.
 * Keying on the slugified name matches how `Feats.jsx` keys 2024 feats and makes deep links and
 * `scrollIntoView` work. Flagged upstream: `index` should be added so both versions behave the same.
 *
 * @param {string} name
 * @returns {string} '' when there is no name
 */
export const slugifyRaceName = (name) => slugify(name);

/**
 * Deep-link key for a SUBRACE — the same index-or-slugified-name scheme `keyRace` applies at the
 * race level (useVersionGatedDeepLinkTarget.js). Most 5e subraces carry an `index` (`hill-dwarf`),
 * but Dragonborn's 10 do not, and no 2024 subrace has one — so the slugified name is the fallback,
 * which makes `?index=hill-dwarf` resolve under BOTH versions. Used by the subrace elements
 * (`Subraces.jsx` / `RaceComponents2024.jsx`), the Races deep-link resolution, and the version-gated
 * matcher hook, so the DOM id and the `?index=` param can never disagree.
 *
 * @param {object} subrace
 * @returns {string} '' when the subrace has neither an index nor a name
 */
export const getSubraceKey = (subrace) => {
    if (!subrace) return '';
    return subrace.index ? slugify(subrace.index) : slugifyRaceName(subrace.name);
};

/**
 * Format an ability-score-increase amount.
 *
 * The data uses the literal string `'variable'` on Ability Score Improvement, whose own description
 * reads "Increase one ability score of your choice by 2, or increase two ability scores of your
 * choice by 1." Printing `+variable` reads as a bug, so that case expands to `+1 or +2`.
 *
 * @param {*} amount - a number, or 'variable'
 * @returns {string} '' when there is nothing to show
 */
export const formatAbilityIncreaseAmount = (amount) => {
    if (amount === undefined || amount === null || amount === '') return '';
    if (amount === 'variable') return '+1 or +2';
    const n = Number(amount);
    if (!Number.isFinite(n)) return String(amount);
    return n >= 0 ? `+${n}` : String(n);
};

/**
 * Get ability bonuses text from race data.
 *
 * 2024 races have no ability scores at all — that is correct 2024 rules — so this returns null for
 * them rather than rendering an empty line.
 *
 * @param {object} race
 * @returns {string|null}
 */
export const getAbilityBonuses = (race) => {
    if (!race) return null;
    if (!race.ability_score_increase && (!race.ability_score_options || race.ability_score_options.length === 0)) {
        return null;
    }

    let bonuses = '';

    if (race.ability_score_increase) {
        bonuses = `${race.ability_score_increase} ${formatAbilityIncreaseAmount(1)}`;
    }

    if (race.ability_score_options && race.ability_score_options.length > 0) {
        bonuses = race.ability_score_options
            .map((option) => `${option.ability_score} +${option.bonus}`)
            .join(', ');
    }

    return bonuses;
};

/**
 * Format a list of `{ ability_score, bonus }` pairs as "Strength +2, Dexterity +1".
 *
 * Shared by the race-level `ability_bonuses` / `ability_bonus_options` and the subrace-level
 * `ability_bonuses`, which all use the same pair shape.
 *
 * @param {Array<{ability_score: string, bonus: number}>} pairs
 * @returns {string} '' when the list is empty
 */
export const formatAbilityPairs = (pairs) => {
    if (!Array.isArray(pairs) || pairs.length === 0) return '';
    return pairs
        .filter((pair) => pair && pair.ability_score)
        .map((pair) => `${pair.ability_score} +${pair.bonus}`)
        .join(', ');
};

/**
 * Get languages text from race data
 * Returns null if no languages exist
 */
export const getLanguages = (race) => {
    if (!race || !race.languages || race.languages.length === 0) {
        return null;
    }
    if (race.language_desc) {
        return race.language_desc;
    }
    return race.languages.join(', ');
};