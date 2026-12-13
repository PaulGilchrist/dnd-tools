import { useEffect, useRef } from 'react';
import { scrollIntoView } from '../../../data/utils';
import { renderHtmlContent } from '../../../utils/htmlUtils';
import { getNameString } from '../../../utils/monsterUtils';
import { getPrerequisites } from '../../../utils/classUtils';
import { SpellSlotsInfo } from '../../common/FieldInfo';
import SubclassSpecificInfo from './SubclassSpecificInfo';
import ClassFeatureItem from './ClassFeatureItem';

// Paladin/Ancients and Paladin/Vengeance each carry TWO class_levels entries at level 3 (the two
// half of the oath's Channel Divinity), so `level` alone is not a unique React key. The feature
// names disambiguate them.
const subclassLevelKey = (level) => {
    const names = (level.features || []).map((feature) => feature.name).join('|');
    return names ? `${level.level}-${names}` : `level-${level.level}`;
};

function PlayerClassSubclasses({ playerClass, shownLevel, shownSubclass, onShowSubclass, getSpells, subclassFeatures }) {
    // A cold ?index=&subclass= deep link mounts this card ALREADY with the subclass selected.
    // The lane's deep-link scroll targets the CLASS card (PlayerClasses.jsx); firing this
    // effect on that first mount raced it and — as the last scrollTo to run — could land the
    // page mid-card instead of at the 61px navbar offset (the PlayerClassLevels precedent).
    // Compare against the previous value so the scroll only fires for USER-initiated
    // subclass changes. A "skip the first run" boolean ref would NOT work — StrictMode's
    // simulated remount preserves refs, so its second effect setup would still scroll.
    const prevShownSubclass = useRef(shownSubclass);
    useEffect(() => {
        const subclassChanged = prevShownSubclass.current !== shownSubclass;
        prevShownSubclass.current = shownSubclass;
        if (subclassChanged && shownSubclass) {
            scrollIntoView(shownSubclass);
        }
    }, [shownSubclass]);

    if (!playerClass || !playerClass.subclasses || playerClass.subclasses.length === 0) {
        return null;
    }

    const currentSubclass = playerClass.subclasses.find((subclass) => subclass.index === shownSubclass);

    return (
        <>
            <div>
                <br />
                <b>Choose {playerClass.subclasses[0].subclass_flavor}:</b>
                <div className="playerClass-subclass-group">
                    {playerClass.subclasses.map((subclass) => (
                        <div key={subclass.index} className="btn-group">
                            <button
                                type="button"
                                className={`btn btn-outline-primary playerClass-btn-subclass ${shownSubclass === subclass.index ? 'active' : ''}`}
                                onClick={() => onShowSubclass(shownSubclass === subclass.index ? '' : subclass.index)}
                            >
                                {subclass.name}
                            </button>
                        </div>
                    ))}
                </div>
                <br/>
                {playerClass.subclasses.map((subclass) => (
                    <div key={subclass.index} id={subclass.index}>
                        {shownSubclass === subclass.index && (
                            <div className="playerClass-subtext">
                                <strong>{subclass.subclass_flavor} - {subclass.name}</strong> - <span dangerouslySetInnerHTML={renderHtmlContent(subclass.description)} /><br />
                                <br/>
                                {subclass.bonus_proficiencies && subclass.bonus_proficiencies.length > 0 && (
                                    <div>
                                        <b>Bonus Proficiencies:</b>&nbsp;{getNameString(subclass.bonus_proficiencies)}<br />
                                    </div>
                                )}
                                {typeof subclass.bonus_skill_proficiencies === 'number' && (
                                    <div>
                                        <b>Bonus Skill Proficiencies:</b>&nbsp;{subclass.bonus_skill_proficiencies}<br />
                                    </div>
                                )}
                                {typeof subclass.hit_point_bonus_per_level === 'number' && subclass.hit_point_bonus_per_level !== 0 && (
                                    <div>
                                        <b>Hit Points per Level:</b>&nbsp;+{subclass.hit_point_bonus_per_level}<br />
                                    </div>
                                )}
                                {/* Subclass Spells */}
                                {subclass.spells && (
                                    <div className="playerClass-margin-bottom-small">
                                        <b>Spells:</b>
                                        <div dangerouslySetInnerHTML={renderHtmlContent(getSpells(subclass.spells))} className="playerClass-spell-list" />
                                    </div>
                                )}
                                {/* Features that are not level specific.
                                    NOTE: this array is empty for all 40 subclasses in the current
                                    data. The guard is kept deliberately so a future upstream change
                                    still renders rather than being silently dropped (plan 01, B6). */}
                                {subclass.features && subclass.features.length > 0 && (
                                    <div>
                                        {subclass.features.map((feature) => {
                                            // Gate on the JOINED text, not the array length: getPrerequisites
                                            // maps level-type prereqs to '' (classUtils), so a non-empty array
                                            // can still join to '' — a length-only gate would dangle the label.
                                            // (Twin of the PlayerClassFeatures gate — keep them identical.)
                                            const prereqText = feature.prerequisites?.length ? getPrerequisites(feature.prerequisites) : '';
                                            return (
                                                <div key={feature.name}>
                                                    <ClassFeatureItem feature={feature} />
                                                    {prereqText && (
                                                        <div>
                                                            <b>Prerequisites:</b>&nbsp;{prereqText}<br />
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                                {/* Subclass Features by Level */}
                                {subclassFeatures && subclassFeatures.length > 0 && (
                                    <div>
                                        {subclassFeatures.map((feature) => (
                                            <div key={`${feature.name}-${feature.level}`}>
                                                <ClassFeatureItem feature={feature} />
                                                <br />
                                            </div>
                                        ))}
                                    </div>
                                )}
                                {/* Subclass Spellcasting + subclass_specific by Level */}
                                {currentSubclass && currentSubclass.class_levels && (
                                    <div className="playerClass-subtext">
                                        {currentSubclass.class_levels.map((level) => (
                                            <div key={subclassLevelKey(level)}>
                                                {level.level === shownLevel && (
                                                    <div>
                                                        {level.spellcasting && (
                                                            <SpellSlotsInfo
                                                                source={level.spellcasting}
                                                                config={{ maxLevel: 9 }}
                                                            />
                                                        )}
                                                        <SubclassSpecificInfo subclassSpecific={level.subclass_specific} />
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </>
    );
}

export default PlayerClassSubclasses;
