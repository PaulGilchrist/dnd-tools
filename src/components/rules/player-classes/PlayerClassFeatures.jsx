import { useEffect } from 'react';
import { scrollIntoView } from '../../../data/utils';
import { renderHtmlContent } from '../../../utils/htmlUtils';
import { scrollBehavior } from '../../../utils/scrollBehavior';
import './PlayerClassFeatures.css';

function PlayerClassFeatures({ features, shownLevel, getPrerequisites }) {
    useEffect(() => {
        if (shownLevel === 0) {
            scrollIntoView(0);
        }
    }, [shownLevel]);

    if (!features || features.length === 0) return null;

    return (
        <div className="playerClass-inner card w-100">
            <div className="card-header clickable" onClick={() => window.scrollTo({ top: 0, behavior: scrollBehavior() })}>
                <div className="card-title">Features</div>
            </div>
            <div className={`card-body player-class-features-card-body ${shownLevel !== 0 ? 'hidden' : ''}`}>
                {features.map((feature) => {
                    // Gate on the JOINED text, not the array length: getPrerequisites maps
                    // level-type prereqs to '' (classUtils), so a non-empty array can still
                    // join to '' — a length-only gate would dangle the bold label.
                    const prereqText = feature.prerequisites?.length ? getPrerequisites(feature.prerequisites) : '';
                    return (
                        <div key={`${feature.name}-${feature.level}`}>
                        <b>{feature.name}:</b>&nbsp;
                              {feature.description && (
                                  <span dangerouslySetInnerHTML={renderHtmlContent(feature.description)} />
                              )}

                            {prereqText && (
                                <div>
                                    <b>Prerequisites:</b>&nbsp;{prereqText}<br />
                                    <br />
                                </div>
                            )}

                            <br />
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default PlayerClassFeatures;

