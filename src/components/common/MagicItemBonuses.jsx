import { renderHtmlContent } from '../../utils/htmlUtils';
import { asPlus } from '../../utils/fieldFormatters';

/**
 * The `bonuses` block.
 *
 * Split out of MagicItemSections once the missing keys were added.
 *
 * Two bugs fixed here:
 *   - The old if-chain read six keys and silently dropped five more that exist in the data:
 *     `spell_attack_bonus` (6), `spell_save_dc_bonus` (1), `strength_check_bonus` (2),
 *     `proficiency_bonus` (1) and the `ability` / `abilities` pair.
 *   - Every value was prefixed with "+" unconditionally, so a prose bonus rendered as
 *     "AC Bonus: +Dexterity modifier (when not wearing armor)". `asPlus` only signs numbers.
 */

/**
 * `bonuses` numeric keys, in display order.
 */
const BONUS_FIELDS = [
    ['attack_bonus', 'Attack Bonus'],
    ['damage_bonus', 'Damage Bonus'],
    ['spell_attack_bonus', 'Spell Attack Bonus'],
    ['spell_save_dc_bonus', 'Spell Save DC Bonus'],
    ['ac_bonus', 'AC Bonus'],
    ['saving_throw_bonus', 'Saving Throw Bonus'],
    ['ability_check_bonus', 'Ability Check Bonus'],
    ['strength_check_bonus', 'Strength Check Bonus'],
    ['proficiency_bonus', 'Proficiency Bonus'],
];

/**
 * @param {object} props
 * @param {object} props.magicItem - a normalised magic item
 */
function Bonuses({ magicItem }) {
    if (!magicItem.bonuses) return null;

    const { bonuses } = magicItem;
    const { ability_score_increase, ability, abilities } = bonuses;
    const parts = ['<b>Bonuses:</b>'];

    BONUS_FIELDS.forEach(([field, label]) => {
        const value = bonuses[field];
        if (value !== undefined && value !== null && value !== '') {
            parts.push(`<b>${label}:</b> ${asPlus(value)}`);
        }
    });

    // `ability` (a string) and `abilities` (a list) are the same idea under two spellings; render
    // whichever is present. Flagged upstream as naming drift.
    const checkAbility = abilities || (ability ? [ability] : null);
    if (checkAbility && checkAbility.length > 0) {
        parts.push(`<b>Ability Checks:</b> ${checkAbility.join(', ')}`);
    }

    if (ability_score_increase) {
        const { amount, ability: score, maximum } = ability_score_increase;
        // `maximum` is absent on 6 of 24 items (Manual of Bodily Health & co.), and printing
        // "(max undefined)" was the old behaviour.
        const max = maximum === undefined || maximum === null ? '' : ` (max ${maximum})`;
        parts.push(`<b>Ability Score Increase:</b> ${asPlus(amount)} to ${score}${max}`);
    }

    return <div dangerouslySetInnerHTML={renderHtmlContent(parts.join('<br />'))} />;
}

export default Bonuses;
export { Bonuses, BONUS_FIELDS };