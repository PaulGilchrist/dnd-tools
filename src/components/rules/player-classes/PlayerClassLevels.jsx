import { useEffect, useRef } from 'react';
import { scrollIntoView } from '../../../data/utils';
import LevelSelector from './LevelSelector';
import AbilityScoreBonuses from './AbilityScoreBonuses';
import ProficiencyBonus from './ProficiencyBonus';
import Feats from './Feats';
import FeatureSpecificInfo from './FeatureSpecificInfo';
import ClassFeatureItem from './ClassFeatureItem';
import BarbarianStats from './BarbarianStats';
import BardStats from './BardStats';
import ClericStats from './ClericStats';
import DruidStats from './DruidStats';
import FighterStats from './FighterStats';
import MonkStats from './MonkStats';
import PaladinStats from './PaladinStats';
import RangerStats from './RangerStats';
import RogueStats from './RogueStats';
import SorcererStats from './SorcererStats';
import WarlockStats from './WarlockStats';
import WizardStats from './WizardStats';
import SpellcastingInfo from './SpellcastingInfo';

function PlayerClassLevels({ playerClass, shownLevel, onShowLevel, classFeatures }) {
    // A cold ?index= deep link mounts this card ALREADY expanded at the default level 1. The
    // lane's deep-link scroll (PlayerClasses.jsx) and the header's scroll both target the card
    // top; firing this effect on that first mount raced them and — as the last scrollTo to run —
    // won, landing the page mid-card instead of at the 61px navbar offset. Compare against the
    // previous value so the scroll only fires for USER-initiated level changes (level buttons).
    // Note: a "skip the first run" boolean ref would NOT work here — StrictMode's simulated
    // remount preserves refs, so its second effect setup would still scroll.
    const prevShownLevel = useRef(shownLevel);
    useEffect(() => {
        const levelChanged = prevShownLevel.current !== shownLevel;
        prevShownLevel.current = shownLevel;
        if (levelChanged && shownLevel > 0) {
            // Every level div carries its own id; scrolling to the bare level number used to hit
            // level 1's wrapper because all 20 divs shared one id.
            scrollIntoView(`level-${shownLevel}`);
        }
    }, [shownLevel]);

    if (!playerClass || !playerClass.class_levels) return null;

    return (
        <>
            <LevelSelector playerClass={playerClass} shownLevel={shownLevel} onShowLevel={onShowLevel} />
            {playerClass.class_levels.map((level) => (
                <div key={level.level} id={`level-${level.level}`}>
                    {level.level === shownLevel && (
                        <div className="playerClass-subtext">
                            <br />
                            {/* Ability Score Bonuses */}
                            {level.ability_score_bonuses !== undefined && (
                                <AbilityScoreBonuses ability_score_bonuses={level.ability_score_bonuses} />
                            )}
                            {/* Proficiency Bonus */}
                            {level.prof_bonus !== undefined && (
                                <ProficiencyBonus prof_bonus={level.prof_bonus} />
                            )}
                            {/* Feats */}
                            <Feats level={level.level} />
                            {/* Class-specific stats */}
                            {playerClass.index === 'barbarian' && level.class_specific && (
                                <BarbarianStats class_specific={level.class_specific} />
                            )}

                            {playerClass.index === 'bard' && level.class_specific && (
                                <BardStats class_specific={level.class_specific} />
                            )}

                            {playerClass.index === 'cleric' && level.class_specific && (
                                <ClericStats class_specific={level.class_specific} />
                            )}

                            {playerClass.index === 'druid' && level.class_specific && (
                                <DruidStats class_specific={level.class_specific} />
                            )}

                            {playerClass.index === 'fighter' && level.class_specific && (
                                <FighterStats class_specific={level.class_specific} />
                            )}

                            {playerClass.index === 'monk' && level.class_specific && (
                                <MonkStats class_specific={level.class_specific} />
                            )}

                            {playerClass.index === 'paladin' && level.class_specific && (
                                <PaladinStats class_specific={level.class_specific} />
                            )}

                            {playerClass.index === 'ranger' && level.class_specific && (
                                <RangerStats class_specific={level.class_specific} />
                            )}

                            {playerClass.index === 'rogue' && level.class_specific && (
                                <RogueStats class_specific={level.class_specific} />
                            )}

                            {playerClass.index === 'sorcerer' && level.class_specific && (
                                <SorcererStats class_specific={level.class_specific} />
                            )}
                            {playerClass.index === 'warlock' && level.class_specific && (
                                <WarlockStats class_specific={level.class_specific} />
                            )}

                            {playerClass.index === 'wizard' && level.class_specific && (
                                <WizardStats class_specific={level.class_specific} />
                            )}
                            {/* Level-level choice counts (Expertise / Fighting Styles) */}
                            <FeatureSpecificInfo featureSpecific={level.feature_specific} />
                            {/* Spellcasting */}
                            {level.spellcasting && (
                                <SpellcastingInfo spellcasting={level.spellcasting} />
                            )}
                            {/* Class Features */}
                            {classFeatures && classFeatures.length > 0 && (
                                <div>
                                    {classFeatures.map((feature) => (
                                        <div key={`${feature.name}-${feature.level}`}>
                                            <ClassFeatureItem feature={feature} showLevel />
                                            <br />
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            ))}
        </>
    );
}

export default PlayerClassLevels;

