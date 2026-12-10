import { renderHtmlContent } from '../../../utils/htmlUtils';
import { stripOptionCategory } from '../../../utils/classUtils';
import { ChoiceInfo } from '../../common/FieldInfoVariants';

/**
 * One class or subclass feature block: heading, description, details and any option lists.
 *
 * Shared by PlayerClassLevels and PlayerClassSubclasses so the two views cannot drift apart.
 * Option lists (`expertise_options`, `subfeature_options`) live on `feature.feature_specific`;
 * their leading category prefix ("Fighting Style: Archery") is stripped because the feature name
 * already says what category it is.
 *
 * @param {object} props
 * @param {object} props.feature
 * @param {boolean} [props.showLevel] prefix the heading with the level the feature was gained
 */
function ClassFeatureItem({ feature, showLevel = false }) {
    if (!feature) return null;

    const specific = feature.feature_specific;
    const heading = showLevel && feature.level !== undefined
        ? `Level ${feature.level}: ${feature.name}`
        : feature.name;

    return (
        <div className="playerClass-feature">
            <b>{heading}:</b>&nbsp;
            {feature.description && (
                <div>
                    <span dangerouslySetInnerHTML={renderHtmlContent(feature.description)} />
                </div>
            )}
            {feature.details && (
                <div>
                    <span dangerouslySetInnerHTML={renderHtmlContent(feature.details)} />
                </div>
            )}
            {specific && specific.expertise_options && (
                <ChoiceInfo
                    source={specific}
                    config={{ field: 'expertise_options', transform: stripOptionCategory }}
                />
            )}
            {specific && specific.subfeature_options && (
                <ChoiceInfo
                    source={specific}
                    config={{ field: 'subfeature_options', transform: stripOptionCategory }}
                />
            )}
        </div>
    );
}

export default ClassFeatureItem;
