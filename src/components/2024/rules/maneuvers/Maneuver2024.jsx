import { asLabel, asList } from '../../../../utils/fieldFormatters';
import { cardToggleProps } from '../../../../utils/cardToggleProps';
import { slugify } from '../../../../utils/slug';

/**
 * One Battle Master maneuver.
 *
 * `description` is the primary content — it is complete prose. Everything else is a *mechanical*
 * summary of the same rule, so it renders as a compact key/value block underneath rather than
 * replacing the description.
 *
 * Several values are machine tokens rather than prose, and are mapped rather than printed raw:
 *   actionType   "attack_rider"      → "Attack rider"
 *   trigger      "melee_damage_taken" → "Melee damage taken"
 *   sizeLimit    "large_or_smaller"  → "Large or smaller"
 *   range        "30_ft"             → "30 ft."
 *   duration     "until_start_of_next_turn" → "Until start of next turn"
 *
 * `damageBonus`, `initiativeBonus` and `movement` are **booleans**, not numbers, so they must not be
 * signed — `asPlus(true)` would print "true". `extraHpExpression` is an expression string
 * ("fighter_level / 2"), likewise not a number.
 */

/** Machine tokens that read better as prose. */
const TOKEN_LABELS = {
    superiority_die: 'Superiority Die',
    large_or_smaller: 'Large or smaller',
    until_start_of_next_turn: 'Until start of next turn',
    until_end_of_next_turn: 'Until end of next turn',
};

/**
 * The file spells distances two ways: `30_ft` on five maneuvers and `8 ft` on one. Both normalise
 * to "30 ft." so the line reads the same everywhere.
 */
const formatRange = (value) => {
    if (typeof value !== 'string') return asLabel(value);
    return value.replace(/^(\d+)[\s_]?ft\.?$/i, '$1 ft.');
};

/** A boolean flag renders as its label; anything else renders as its value. */
const FlagLine = ({ label, value }) => {
    if (value === undefined || value === null || value === '') return null;
    return <div><b>{label}:</b>&nbsp;{value === true ? 'Yes' : value === false ? 'No' : value}</div>;
};

const Line = ({ label, children }) => {
    if (children === undefined || children === null || children === '') return null;
    return <div><b>{label}:</b>&nbsp;{children}</div>;
};

function Maneuver2024({ maneuver, expand, onExpand }) {
    const isExpanded = expand;

    const toggleDetails = () => {
        // Optional-call guard (F8 class, 2026-12-13 wave 2; wave 1 Feat precedent):
        // onExpand is a parent notification and may be omitted — an unguarded call
        // threw TypeError on header click. Fully controlled card (isExpanded = expand
        // prop), so a prop-less click is a silent no-op — expansion stays
        // parent-driven.
        onExpand?.(!isExpanded);
    };

    if (!maneuver) return null;

    // The file has no `index` on any of the 20 maneuvers, so the slugified name is the only key
    // available — the same approach the 2024 race and feat cards use.
    const maneuverId = slugify(maneuver.name);

    // `saveType` and `saveAbility` usually carry the same ability ("STR", "STR"); printing both
    // read as "Save: STR STR". Collapse them when they agree.
    const save = [...new Set([maneuver.saveType, maneuver.saveAbility].filter(Boolean))].join(' ');

    return (
        <div className={`card w-100 ${isExpanded ? 'active' : ''}`} id={maneuverId}>
            {/* Shared keyboard-toggle contract (cardToggleProps) — whole-header variant. */}
            <div className="card-header clickable" {...cardToggleProps(isExpanded, toggleDetails)}>
                <div className="card-title">{maneuver.name}</div>
                {maneuver.actionType && (
                    <span className="card-badges">
                        <span className="category-badge">{asLabel(maneuver.actionType)}</span>
                    </span>
                )}
            </div>

            {isExpanded && (
                <div className="card-body">
                    <div className="card-text">
                        {maneuver.description}

                        <div className="maneuver-details">
                            {maneuver.actionType && (
                                <Line label="Action">{asLabel(maneuver.actionType)}</Line>
                            )}
                            {Array.isArray(maneuver.skills) && maneuver.skills.length > 0 && (
                                <Line label="Skills">{asList(maneuver.skills)}</Line>
                            )}
                            <FlagLine label="Applies to Initiative" value={maneuver.initiativeBonus} />
                            {maneuver.dieExpression && (
                                <Line label="Die">
                                    {TOKEN_LABELS[maneuver.dieExpression] || asLabel(maneuver.dieExpression)}
                                </Line>
                            )}
                            {maneuver.value !== undefined && maneuver.value !== null && (
                                <Line label="Value">{maneuver.value}</Line>
                            )}
                            {maneuver.range && <Line label="Range">{formatRange(maneuver.range)}</Line>}
                            {maneuver.trigger && <Line label="Trigger">{asLabel(maneuver.trigger)}</Line>}
                            {maneuver.ability && <Line label="Ability">{maneuver.ability}</Line>}
                            {Array.isArray(maneuver.modifierAbility) && maneuver.modifierAbility.length > 0 && (
                                <Line label="Modifier Ability">{asList(maneuver.modifierAbility)}</Line>
                            )}
                            {save && <Line label="Save">{save}</Line>}
                            {maneuver.conditionInflicted && (
                                <Line label="Inflicts">{asLabel(maneuver.conditionInflicted)}</Line>
                            )}
                            {/* A boolean on 9 maneuvers — never signed. */}
                            <FlagLine label="Damage Bonus" value={maneuver.damageBonus} />
                            <FlagLine label="Movement" value={maneuver.movement} />
                            {maneuver.duration && (
                                <Line label="Duration">
                                    {TOKEN_LABELS[maneuver.duration] || asLabel(maneuver.duration)}
                                </Line>
                            )}
                            {maneuver.sizeLimit && (
                                <Line label="Size limit">
                                    {TOKEN_LABELS[maneuver.sizeLimit] || asLabel(maneuver.sizeLimit)}
                                </Line>
                            )}
                            {maneuver.extraHpExpression && (
                                <Line label="Extra HP">{maneuver.extraHpExpression}</Line>
                            )}
                            {maneuver.effect && <Line label="Effect">{asLabel(maneuver.effect)}</Line>}
                        </div>

                        {(maneuver.reactionEffect || maneuver.reactionSaveType
                            || maneuver.reactionDuration || maneuver.reactionRange) && (
                            <div className="maneuver-reaction">
                                <b>Reaction</b>
                                {maneuver.reactionEffect && (
                                    <Line label="Effect">{asLabel(maneuver.reactionEffect)}</Line>
                                )}
                                {maneuver.reactionSaveType && (
                                    <Line label="Save">{maneuver.reactionSaveType}</Line>
                                )}
                                {maneuver.reactionDuration && (
                                    <Line label="Duration">
                                        {TOKEN_LABELS[maneuver.reactionDuration] || asLabel(maneuver.reactionDuration)}
                                    </Line>
                                )}
                                {maneuver.reactionRange && (
                                    <Line label="Range">{formatRange(maneuver.reactionRange)}</Line>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default Maneuver2024;