import { asLabel } from '../../utils/fieldFormatters';

/**
 * The `rangeEffects` block on Crossbow Expert, Sharpshooter and Spell Sniper (3 feats per rule
 * version).
 *
 * The keys are boolean flags plus two scope strings, so each becomes a bullet rather than a value.
 *
 * @param {object} props
 * @param {object} props.rangeEffects
 */
function RangeEffects({ rangeEffects }) {
    if (!rangeEffects || typeof rangeEffects !== 'object') return null;

    const bullets = [];

    if (rangeEffects.ignoresMeleeDisadvantage) {
        bullets.push('Ignores disadvantage on ranged attack rolls in melee');
    }
    if (rangeEffects.ignoresLongRangeDisadvantage) {
        bullets.push('Ignores the long range disadvantage on attack rolls');
    }
    if (rangeEffects.appliesToWeaponType) {
        bullets.push(`Applies to: ${asLabel(rangeEffects.appliesToWeaponType)}`);
    }
    if (rangeEffects.appliesToAttackType) {
        const type = String(rangeEffects.appliesToAttackType).toLowerCase();
        bullets.push(`Applies to: ${type === 'spell' ? 'spell attacks' : asLabel(type)}`);
    }
    if (rangeEffects.spellRangeBonus !== undefined && rangeEffects.spellRangeBonus !== null) {
        bullets.push(`Spell range +${rangeEffects.spellRangeBonus} ft.`);
    }

    if (bullets.length === 0) return null;

    return (
        <div className="feat-range-effects">
            <b>Range Effects:</b>
            <ul>
                {bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
            </ul>
        </div>
    );
}

export default RangeEffects;