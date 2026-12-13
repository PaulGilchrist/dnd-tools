import { renderHtmlContent } from '../../utils/htmlUtils';
import { cardToggleProps } from '../../utils/cardToggleProps';
import { formatAbilityPairs } from '../../utils/raceUtils';
import { ChoiceInfo } from '../common/FieldInfoVariants';
import Subraces from './Subraces';

/**
 * One 5e racial trait: name, description and any proficiency choice.
 *
 * `traits[].proficiency_choices` duplicates the race-level `starting_proficiency_options` on Dwarf
 * and Half-Elf; both render, and the duplication is flagged upstream.
 */
function RaceTrait({ trait }) {
    if (!trait) return null;

    return (
        <div className="trait-container">
            <b>{trait.name || 'Trait'}</b>
            {trait.description && (
                <div className="trait-description-md">
                    <div dangerouslySetInnerHTML={renderHtmlContent(trait.description)} />
                </div>
            )}
            {trait.proficiency_choices && (
                <ChoiceInfo
                    source={trait}
                    config={{ field: 'proficiency_choices', label: 'Proficiency Choices' }}
                />
            )}
        </div>
    );
}

function RaceItem({ race, expand, onExpand }) {
    const isExpanded = expand;

    if (!race) {
        return null;
    }

    const toggleDetails = () => {
        // Optional-call guard (F8 class, 2026-12-13 wave 1; AbilityScore run1#69
        // precedent): onExpand is a parent notification and may be omitted — an
        // unguarded call threw TypeError on header click. Fully controlled card
        // (isExpanded = expand prop), so a prop-less click is a silent no-op —
        // expansion stays parent-driven.
        onExpand?.(!isExpanded);
    };

    const abilityBonuses = formatAbilityPairs(race.ability_bonuses);

    const languages = race.languages && race.languages.length > 0
        ? (race.language_desc || race.languages.join(', '))
        : null;

    const hasTraits = Array.isArray(race.traits) && race.traits.length > 0;

    return (
        <div className={`card w-100 ${isExpanded ? 'active' : ''}`} id={race.index}>
            {/* Shared keyboard-toggle contract (cardToggleProps) — whole-header variant. */}
            <div className="card-header clickable" {...cardToggleProps(isExpanded, toggleDetails)}>
                <div>
                    <div className="card-title">{race.name}</div>
                    <div>
                        <i>Size: {race.size}, Speed: {race.speed} feet</i>
                    </div>
                </div>
            </div>

            {isExpanded && (
                <div className="card-body">
                    {/* Basic Information */}
                    <div>
                        {abilityBonuses && (
                            <div>
                                <b>Ability Bonuses:</b>&nbsp;{abilityBonuses}<br />
                            </div>
                        )}

                        {race.age && (
                            <div>
                                <b>Age:</b>&nbsp;{race.age}<br />
                            </div>
                        )}
                        {race.alignment && (
                            <div>
                                <b>Alignment:</b>&nbsp;{race.alignment}<br />
                            </div>
                        )}

                        {race.size_description && (
                            <div>
                                <b>Size:</b>&nbsp;{race.size_description}<br />
                            </div>
                        )}

                        {/* String, not array, on both Dwarf ("Poison") and Tiefling ("Fire"). */}
                        {race.damage_resistance && (
                            <div>
                                <b>Damage Resistance:</b>&nbsp;{race.damage_resistance}<br />
                            </div>
                        )}

                        {race.starting_proficiencies && race.starting_proficiencies.length > 0 && (
                            <div>
                                <b>Starting Proficiencies:</b>&nbsp;{race.starting_proficiencies.join(', ')}<br />
                            </div>
                        )}

                        {race.starting_proficiency_options && (
                            <ChoiceInfo
                                source={race}
                                config={{ field: 'starting_proficiency_options', label: 'Starting Proficiencies' }}
                            />
                        )}

                        {race.ability_bonus_options && (
                            <div>
                                <b>Ability Bonus Options:</b>&nbsp;
                                Choose {race.ability_bonus_options.choose} from&nbsp;
                                {formatAbilityPairs(race.ability_bonus_options.from)}
                            </div>
                        )}

                        {race.language_options && (
                            <ChoiceInfo
                                source={race}
                                config={{ field: 'language_options', label: 'Language Options' }}
                            />
                        )}
                    </div>

                    {/* Languages */}
                    {languages && (
                        <div className="section-divider">
                            <hr />
                            <h5>Languages</h5>
                            {languages}
                        </div>
                    )}

                    {/* Traits */}
                    {hasTraits && (
                        <div className="section-divider">
                            <hr />
                            <h5>Racial Traits</h5>
                            {race.traits.map((trait) => <RaceTrait key={trait.name} trait={trait} />)}
                        </div>
                    )}

                    {/* Subraces */}
                    {race.subraces && race.subraces.length > 0 && (
                        <Subraces subraces={race.subraces} />
                    )}

                    {/* Book Reference */}
                    {race.book && (
                        <div className="book-reference">
                            <b>Source:</b>&nbsp;{race.book} (page {race.page})
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default RaceItem;