import { useState } from 'react';
import { renderHtmlContent } from '../../../../utils/htmlUtils';
import PlayerClass2024Header from './PlayerClass2024Header';
import PlayerClass2024Majors from './PlayerClass2024Majors';
import PlayerClass2024CoreTraits from './PlayerClass2024CoreTraits';
import PlayerClass2024LevelProgression from './PlayerClass2024LevelProgression';
import PlayerClass2024Multiclassing from './PlayerClass2024Multiclassing';

// shownMajor/onShowMajor: the 2024 major-option selection is CONTROLLED by the lane
// (PlayerClasses.jsx) through the dedicated ?major= URL param — the component used to
// keep it in local state, so reload / deep link / version toggle lost it (issue S2's
// sibling problem, one level up). shownMajor stays the RAW major display name (the DOM
// ids and the level-progression required_major gates compare against it); the lane
// slugifies only for the URL value.
function PlayerClass2024({ playerClass, expand, onExpand, shownMajor = '', onShowMajor }) {
    const isExpanded = !!expand;
    const [shownLevel, setShownLevel] = useState(1);

    const toggleDetails = () => {
        onExpand(!isExpanded);
    };

    const showLevel = (level) => {
        if (level === shownLevel) {
            setShownLevel(0);
        } else {
            setShownLevel(level);
        }
    };

    const handleToggle = () => {
        // toggleDetails() already forwards to onExpand; calling it again fired onExpand twice.
        toggleDetails();
    };

    if (!playerClass) {
        return null;
    }

    return (
        <div className={`outer card w-100 ${isExpanded ? 'active' : ''}`} id={playerClass.index}>
            <PlayerClass2024Header 
                playerClass={playerClass}
                isExpanded={isExpanded}
                onToggle={handleToggle}
            />

            {isExpanded && (
                <div className="card-body">
                    {/* Class Description */}
                    {playerClass.class_description && (
                        <span dangerouslySetInnerHTML={renderHtmlContent(playerClass.class_description)} />
                    )}

                    {/* Core Traits */}
                     {(playerClass.primary_ability || playerClass.hit_point_die || playerClass.saving_throw_proficiencies || playerClass.skill_proficiency_choices || playerClass.skill_proficiencies_choices || playerClass.skill_proficiencies || playerClass.weapon_proficiencies || playerClass.armor_training || playerClass.tool_proficiencies || playerClass.languages || playerClass.language_choices || playerClass.spell_casting_ability || playerClass.starting_equipment) && (
                         <PlayerClass2024CoreTraits playerClass={playerClass} />
                     )}

                    {/* Major Options (Subclasses) */}
                    {playerClass.majors && playerClass.majors.length > 0 && (
                        <div>
                            <PlayerClass2024Majors
                                playerClass={playerClass}
                                shownMajor={shownMajor}
                                shownLevel={shownLevel}
                                onShowMajor={onShowMajor}
                            />
                        </div>
                    )}

                    {/* Level Progression */}
                    {playerClass.class_levels && (
                        <PlayerClass2024LevelProgression 
                           playerClass={playerClass}
                           shownLevel={shownLevel}
                           shownMajor={shownMajor}
                           onShowLevel={showLevel}
                        />
                    )}

                    {/* Multiclassing Info */}
                    <PlayerClass2024Multiclassing multiclassing={playerClass.multiclassing} />
                </div>
            )}
        </div>
    );
}

export default PlayerClass2024;
