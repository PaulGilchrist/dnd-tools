import { renderHtmlContent } from '../../../../utils/htmlUtils';
import { getSubraceKey } from '../../../../utils/raceUtils';
import { ChoiceInfo } from '../../../common/FieldInfoVariants';

/**
 * One racial trait: name, description and any proficiency choice.
 *
 * Extracted so `RaceSubraces` can reuse it — 2024 subraces carry `traits` on 6 of them and used to
 * have their traits ignored entirely.
 */
function RaceTraitItem({ trait }) {
    if (!trait) return null;

    const traitName = trait.name || 'Trait';

    return (
        <div className="trait-container-sm">
            <span className="trait-name-sm">{traitName}</span>
            {trait.description && (
                <div className="trait-description">
                    <div dangerouslySetInnerHTML={renderHtmlContent(trait.description)} />
                </div>
            )}
            {trait.proficiency_choices && (
                <ChoiceInfo
                    source={trait}
                    config={{ field: 'proficiency_choices', label: 'Proficiencies' }}
                />
            )}
        </div>
    );
}

/**
 * RaceTraits - Renders racial traits for a race
 */
function RaceTraits({ race }) {
    if (!race.traits || race.traits.length === 0) {
        return null;
    }

    return (
        <div className="section-divider">
            <h5>Racial Traits</h5>
            {race.traits.map((trait) => <RaceTraitItem key={trait.name} trait={trait} />)}
        </div>
    );
}

/**
 * RaceSubraces - Renders subraces for a race
 *
 * Subraces carry `languages` (16), `traits` (6), `damage_resistance` (13) and
 * `hit_point_bonus_per_level` (1) in the 2024 data; the old version rendered only name + description.
 */
function RaceSubraces({ race }) {
    if (!race.subraces || race.subraces.length === 0) {
        return null;
    }

    return (
        <div className="section-divider">
            <h5>Subraces</h5>
            {race.subraces.map((subrace, idx) => (
                // Deep-link id: 2024 subrace entries carry no `index` field, so the key is the
                // slugified name (getSubraceKey mirrors the 5e scheme — index when present).
                // `|| undefined` drops the attribute for a nameless+index-less subrace.
                <div key={subrace.name || `subrace-${idx}`} className="subrace-item" id={getSubraceKey(subrace) || undefined}>
                    <span className="subrace-item-name">{subrace.name || `Subrace ${idx + 1}`}</span>
                    {subrace.description && (
                        <div className="subrace-item-description">
                            <div dangerouslySetInnerHTML={renderHtmlContent(subrace.description)} />
                        </div>
                    )}

                    {subrace.hit_point_bonus_per_level !== undefined
                        && subrace.hit_point_bonus_per_level !== null
                        && subrace.hit_point_bonus_per_level !== 0 && (
                        <div>
                            <b>Hit Points per Level:</b>&nbsp;+{subrace.hit_point_bonus_per_level}
                        </div>
                    )}

                    {subrace.damage_resistance && (
                        <div>
                            <b>Damage Resistance:</b>&nbsp;{subrace.damage_resistance}
                        </div>
                    )}

                    {Array.isArray(subrace.languages) && subrace.languages.length > 0 && (
                        <div>
                            <b>Languages:</b>&nbsp;{subrace.languages.join(', ')}
                        </div>
                    )}

                    {Array.isArray(subrace.traits) && subrace.traits.length > 0 && subrace.traits.map(
                        (trait) => <RaceTraitItem key={trait.name} trait={trait} />
                    )}
                </div>
            ))}
        </div>
    );
}

export { RaceTraits, RaceSubraces, RaceTraitItem };