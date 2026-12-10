import { asLabel, asRange, asList } from '../../utils/fieldFormatters';

/**
 * The small structured blocks magic items carry: light, healing, temporary hit points, cooldown,
 * special effects, ability checks, condition immunity, disadvantage and speed/range.
 *
 * Split out of MagicItemSections, which was already at 286 of its 300-line limit.
 *
 * Units are only ever applied to numbers. `speed` values are either a number of feet or a phrase
 * ("your Speed", "varies by size", "16 mph (max 144 miles per day)"), and appending " ft." to a
 * phrase would invent a unit the data does not claim.
 *
 * `weight_capacity` is deliberately **not** rendered here: its values mix carrying-capacity
 * multipliers (0.5–10) with pounds (400–8000) and the units are undocumented upstream (README Q3 —
 * do not guess a multiplier). It is declared as an exclusion in the field registry instead.
 */

const LightProperties = ({ lightProperties }) => {
    if (!lightProperties || typeof lightProperties !== 'object') return null;

    const { bright_light_radius: bright, dim_light_radius: dim, light_type: lightType } = lightProperties;
    if (bright === undefined && dim === undefined && !lightType) return null;

    const radii = [];
    if (bright !== undefined && bright !== null) radii.push(`${bright} ft. bright`);
    if (dim !== undefined && dim !== null) radii.push(`${dim} ft. dim`);

    return (
        <div>
            <b>Light:</b>&nbsp;{radii.join(', ')}
            {lightType && <span> ({lightType})</span>}
        </div>
    );
};

const HealingProperties = ({ healingProperties }) => {
    if (!healingProperties || !healingProperties.hit_points_regained) return null;

    return (
        <div>
            <b>Healing:</b>&nbsp;{healingProperties.hit_points_regained} HP
        </div>
    );
};

const TemporaryHitPoints = ({ temporaryHitPoints }) => {
    if (!temporaryHitPoints || typeof temporaryHitPoints !== 'object') return null;

    const { amount, duration } = temporaryHitPoints;
    if (!amount) return null;

    return (
        <div>
            <b>Temporary Hit Points:</b>&nbsp;{amount}{duration ? ` for ${duration}` : ''}
        </div>
    );
};

const Cooldown = ({ cooldown }) => {
    if (!cooldown) return null;
    return <div><b>Cooldown:</b>&nbsp;{cooldown}</div>;
};

const SpecialEffects = ({ specialEffects }) => {
    if (!Array.isArray(specialEffects) || specialEffects.length === 0) return null;

    return (
        <div>
            <b>Special Effects:</b>
            <ul>
                {specialEffects.map((effect) => (
                    <li key={effect.name}>
                        <b>{effect.name}:</b> {effect.description}
                    </li>
                ))}
            </ul>
        </div>
    );
};

const AbilityChecks = ({ abilityChecks }) => {
    if (!Array.isArray(abilityChecks) || abilityChecks.length === 0) return null;

    return (
        <div>
            <b>Ability Checks:</b>
            <ul>
                {abilityChecks.map((check) => (
                    <li key={`${check.dc}-${check.ability}`}>
                        DC {check.dc} {check.ability}: {check.description}
                    </li>
                ))}
            </ul>
        </div>
    );
};

const ConditionsImmunity = ({ conditionsImmunity }) => {
    if (!Array.isArray(conditionsImmunity) || conditionsImmunity.length === 0) return null;
    return <div><b>Condition Immunities:</b>&nbsp;{asList(conditionsImmunity)}</div>;
};

const DisadvantageDisadvantage = ({ disadvantageDisadvantage }) => {
    if (!disadvantageDisadvantage || !Array.isArray(disadvantageDisadvantage.disadvantage_on)
        || disadvantageDisadvantage.disadvantage_on.length === 0) {
        return null;
    }

    return (
        <div>
            <b>Disadvantage on:</b>&nbsp;{asList(disadvantageDisadvantage.disadvantage_on)}
        </div>
    );
};

/** A number of feet; a phrase is passed through untouched so no unit is invented for it. */
const formatSpeed = (value) => {
    if (value === undefined || value === null || value === '') return '';
    return typeof value === 'number' ? `${value} ft.` : String(value);
};

/**
 * Only the five movement types the data actually uses. `base_speed: 3` on a deleted creature entry
 * is what made the units look ambiguous; every remaining value is unambiguous (see README Q3).
 */
const SPEED_LABELS = [
    ['base_speed', 'base'],
    ['fly_speed', 'fly'],
    ['swim_speed', 'swim'],
    ['climb_speed', 'climb'],
    ['burrow_speed', 'burrow'],
];

const Speed = ({ speed }) => {
    if (!speed || typeof speed !== 'object') return null;

    const parts = SPEED_LABELS
        .filter(([key]) => speed[key] !== undefined && speed[key] !== null && speed[key] !== '')
        .map(([key, label]) => `${label} ${formatSpeed(speed[key])}`);

    if (parts.length === 0) return null;
    return <div><b>Speed:</b>&nbsp;{parts.join(', ')}</div>;
};

/**
 * `range` keys, in display order. The file uses a flat bag of keys rather than one shape:
 * `normal` (38 items) is the item's own range, `long`/`melee`/`cone` are bare numbers, and
 * `ranged_range` / `melee_range` are the weapon-style pair.
 */
const RANGE_LABELS = [
    ['normal', 'Range'],
    ['long', 'Long Range'],
    ['melee_range', 'Melee Range'],
    ['melee', 'Melee'],
    ['ranged_range', 'Ranged Range'],
    ['cone', 'Cone'],
    ['awareness_range', 'Awareness Range'],
    ['command_range', 'Command Range'],
    ['thunderclap_range', 'Thunderclap Range'],
    ['earthquake_radius', 'Earthquake Radius'],
];

const Range = ({ range }) => {
    if (!range || typeof range !== 'object') return null;

    const lines = RANGE_LABELS
        .filter(([key]) => range[key] !== undefined && range[key] !== null && range[key] !== '')
        .map(([key, label]) => ({ key, label, text: asRange(range[key]) }))
        .filter((line) => line.text);

    // `area_of_effect` reuses the 2024 spell shape ({ shape, size }).
    const aoe = range.area_of_effect && typeof range.area_of_effect === 'object'
        ? range.area_of_effect
        : null;
    const aoeText = aoe && (aoe.shape || aoe.size)
        ? [asLabel(aoe.shape), aoe.size].filter(Boolean).join(' ')
        : '';

    if (lines.length === 0 && !aoeText) return null;

    return (
        <div>
            {lines.map((line) => (
                <div key={line.key}>
                    <b>{line.label}:</b>&nbsp;{line.text}
                </div>
            ))}
            {aoeText && (
                <div>
                    <b>Area of Effect:</b>&nbsp;{aoeText}
                </div>
            )}
        </div>
    );
};

/**
 * @param {object} props
 * @param {object} props.magicItem - a normalised magic item
 */
function MagicItemTraits({ magicItem }) {
    if (!magicItem) return null;

    return (
        <div className="magic-item-traits">
            <LightProperties lightProperties={magicItem.lightProperties} />
            <HealingProperties healingProperties={magicItem.healingProperties} />
            <TemporaryHitPoints temporaryHitPoints={magicItem.temporaryHitPoints} />
            <Cooldown cooldown={magicItem.cooldown} />
            <SpecialEffects specialEffects={magicItem.specialEffects} />
            <AbilityChecks abilityChecks={magicItem.abilityChecks} />
            <ConditionsImmunity conditionsImmunity={magicItem.conditionsImmunity} />
            <DisadvantageDisadvantage disadvantageDisadvantage={magicItem.disadvantageDisadvantage} />
            <Speed speed={magicItem.speed} />
            <Range range={magicItem.range} />
        </div>
    );
}

export default MagicItemTraits;