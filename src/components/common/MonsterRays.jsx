import MonsterGenericFields from './MonsterGenericFields';
import { withRolledAverage } from '../../utils/monsterActionFormat';
import { asLabel } from '../../utils/fieldFormatters';

// Keys rendered as prose clauses; everything else falls through to the generic renderer so the
// engine-internal sub-keys (ladder, aoe, te_grants, …) stay reachable per the Q2 decision.
const PROSE_KEYS = new Set([
    'key',
    'name',
    'save_ability',
    'damage_dice',
    'damage_type',
    'damage_dice_secondary',
    'damage_type_secondary',
    'dc_success',
    'conditions',
    'save_effect',
    'duration_note',
    'zero_hp_clause',
]);

/**
 * One ray of a multi-ray action (Beholder and kin).
 */
function RayRow({ ray }) {
    if (!ray || typeof ray !== 'object') return null;

    const clauses = [];
    const push = (key, text) => { if (text) clauses.push({ key, text }); };

    push('save_ability', ray.save_ability ? `${ray.save_ability} saving throw` : '');

    const damage = withRolledAverage(ray.damage_dice);
    if (damage || ray.damage_type) {
        push('damage', `${damage}${ray.damage_type ? ` ${String(ray.damage_type).toLowerCase()}` : ''} damage`);
    }
    if (ray.damage_dice_secondary || ray.damage_type_secondary) {
        push('damage_secondary', `and ${withRolledAverage(ray.damage_dice_secondary)}${ray.damage_type_secondary ? ` ${String(ray.damage_type_secondary).toLowerCase()}` : ''} damage`);
    }
    if (ray.dc_success && ray.dc_success !== 'none') {
        push('dc_success', `Success: ${asLabel(ray.dc_success)}`);
    }
    if (Array.isArray(ray.conditions) && ray.conditions.length > 0) {
        push('conditions', `the target has the ${ray.conditions.map(asLabel).join(' and ')} condition`);
    }
    if (ray.save_effect) clauses.push({ key: 'save_effect', text: ray.save_effect });
    if (ray.duration_note) clauses.push({ key: 'duration_note', text: ray.duration_note });
    if (ray.zero_hp_clause) clauses.push({ key: 'zero_hp_clause', text: ray.zero_hp_clause });

    const rest = Object.entries(ray)
        .filter(([key]) => !PROSE_KEYS.has(key))
        .map(([key, value]) => ({ key, value }));

    return (
        <div className="monster-ray">
            <b>{ray.name || asLabel(ray.key)}</b>
            {clauses.length > 0 && (
                <div className="monster-ray-clauses">
                    {clauses.map((clause, index) => (
                        <span key={clause.key}>
                            {clause.text}
                            {index < clauses.length - 1 ? '; ' : ''}
                        </span>
                    ))}
                </div>
            )}
            {rest.length > 0 && <MonsterGenericFields fields={rest} />}
        </div>
    );
}

/**
 * The rays sub-table for a multi-ray action.
 *
 * @param {object} props
 * @param {Array<object>} props.rays
 */
function MonsterRays({ rays }) {
    if (!Array.isArray(rays) || rays.length === 0) return null;

    return (
        <div className="monster-rays">
            <b>Eye Rays:</b>
            {rays.map((ray) => <RayRow key={ray.key || ray.name} ray={ray} />)}
        </div>
    );
}

export default MonsterRays;