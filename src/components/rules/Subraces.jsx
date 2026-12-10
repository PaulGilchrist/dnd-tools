import { ChoiceInfo } from '../common/FieldInfoVariants';
import { getSubraceKey } from '../../utils/raceUtils';
import '../common/index.css';

/**
 * One subrace racial trait.
 *
 * `racial_traits[].proficiencies` and `.trait_specific` were never rendered — the Tinker subrace is
 * the only one with proficiencies today, but the feature exists and coverage requires it.
 */
function SubraceTrait({ trait }) {
    if (!trait) return null;

    const description = Array.isArray(trait.description)
        ? trait.description.join(' ')
        : trait.description;

    return (
        <div className="subrace-trait">
            <b>{trait.name}</b>
            {description && <div>{description}</div>}
            {Array.isArray(trait.proficiencies) && trait.proficiencies.length > 0 && (
                <div>
                    <b>Proficiencies:</b>&nbsp;{trait.proficiencies.join(', ')}
                </div>
            )}
            {/* NB most traits carry `proficiencies: []` and `trait_specific: null`; both are
                truthy-ish checks that would otherwise render an empty label. */}
            {trait.trait_specific && trait.trait_specific.spell_options && (
                <ChoiceInfo
                    source={trait.trait_specific}
                    config={{ field: 'spell_options', label: 'Cantrips' }}
                />
            )}
        </div>
    );
}

function Subraces({ subraces }) {
    if (!subraces || subraces.length === 0) {
        return null;
    }

    return (
        <div className="subrace-section">
            <hr />
            <h5>Subraces</h5>
            {subraces.map((subrace) => (
                // Deep-link id: the subrace's own key (index, else slugified name — Dragonborn's
                // 10 carry no index), so `?index=hill-dwarf` can address this element directly.
                // `|| undefined` drops the attribute entirely for a nameless+index-less subrace.
                <div key={subrace.name} className="subrace-card" id={getSubraceKey(subrace) || undefined}>
                    <h5>{subrace.name}</h5>

                    {subrace.description && (
                        <div className="subrace-description-sm">
                            {subrace.description}
                        </div>
                    )}

                    {/* Ability Bonuses */}
                    {subrace.ability_bonuses && subrace.ability_bonuses.length > 0 && (
                        <div className="subrace-info">
                            <b>Ability Bonuses:</b>&nbsp;
                            {subrace.ability_bonuses.map((bonus) => (
                                <span key={bonus.ability_score}>{bonus.ability_score} +{bonus.bonus}, </span>
                            ))}
                        </div>
                    )}

                    {/* Hit Points per Level — Hill Dwarf carries 1. */}
                    {subrace.hit_point_bonus_per_level !== undefined
                        && subrace.hit_point_bonus_per_level !== null
                        && subrace.hit_point_bonus_per_level !== 0 && (
                        <div className="subrace-info">
                            <b>Hit Points per Level:</b>&nbsp;+{subrace.hit_point_bonus_per_level}
                        </div>
                    )}

                    {/* Speed */}
                    {subrace.speed && (
                        <div className="subrace-info">
                            <b>Speed:</b>&nbsp;{subrace.speed} feet<br />
                        </div>
                    )}

                    {/* Damage Resistance */}
                    {subrace.damage_resistance && (
                        <div className="subrace-info">
                            <b>Damage Resistance:</b>&nbsp;{subrace.damage_resistance}
                        </div>
                    )}

                    {/* Starting Proficiencies */}
                    {subrace.starting_proficiencies && subrace.starting_proficiencies.length > 0 && (
                        <div className="subrace-info">
                            <b>Starting Proficiencies:</b>&nbsp;{subrace.starting_proficiencies.join(', ')}<br />
                        </div>
                    )}

                    {/* Racial Traits — rendered once. The old version repeated the same
                        name + description under a second "Special Options" heading. */}
                    {subrace.racial_traits && subrace.racial_traits.length > 0 && (
                        <div className="subrace-traits">
                            <b>Racial Traits:</b><br />
                            {subrace.racial_traits.map((trait) => (
                                <SubraceTrait key={trait.name} trait={trait} />
                            ))}
                        </div>
                    )}

                    {/* Language Options */}
                    {subrace.language_options && (
                        <ChoiceInfo
                            source={subrace}
                            config={{ field: 'language_options', label: 'Language Options' }}
                        />
                    )}

                    <hr />
                </div>
            ))}
        </div>
    );
}

export default Subraces;
export { SubraceTrait };