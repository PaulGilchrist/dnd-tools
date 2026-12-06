import { asUses } from '../../../utils/fieldFormatters';

/**
 * Renders `class_levels[].feature_specific` — the count-based choices a level grants.
 *
 * Two shapes exist in the data:
 *   { expertise: { count, prerequisite } }        Bard 3/10, Rogue 1/6
 *   { fighting_style: { count } }                 Fighter 1, Paladin 2, Ranger 2
 *
 * The option *lists* (expertise_options / subfeature_options) live on the individual features and
 * are rendered by ChoiceInfo in PlayerClassLevels / PlayerClassSubclasses.
 */
function FeatureSpecificInfo({ featureSpecific }) {
    if (!featureSpecific) return null;

    const { expertise, fighting_style: fightingStyle } = featureSpecific;
    if (!expertise && !fightingStyle) return null;

    const prerequisite = expertise && expertise.prerequisite
        ? expertise.prerequisite.replace(/_/g, ' ')
        : '';

    return (
        <div>
            {expertise && expertise.count > 0 && (
                <div>
                    <b>Expertise:</b>&nbsp;{asUses(expertise.count, 'skill')}
                    {prerequisite && <span>&nbsp;(requires {prerequisite})</span>}
                    <br />
                </div>
            )}

            {fightingStyle && fightingStyle.count > 0 && (
                <div>
                    <b>Fighting Styles:</b>&nbsp;{fightingStyle.count}<br />
                </div>
            )}
        </div>
    );
}

export default FeatureSpecificInfo;
