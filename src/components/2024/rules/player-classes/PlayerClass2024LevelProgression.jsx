import React from 'react';
import { renderHtmlContent } from '../../../../utils/htmlUtils';
import FeatureSpecificInfo from '../../../rules/player-classes/FeatureSpecificInfo';
import {
    Feats2024,
    ExtraAttacks,
    EnergyInfo,
    SpellcastingInfo,
    ClassSpecificInfo,
    BarbarianInfo,
    BardicInfo,
    ChannelDivinity,
    DruidInfo,
    FighterInfo,
    MonkInfo,
    RangerInfo,
    RogueInfo,
    SorcererInfo,
    WarlockInfo
} from './ClassLevelRenderers';
import './PlayerClass2024LevelProgression.css';

// One info renderer per class. Rendering all of them for every class (as this component used to)
// duplicated any field declared in two configs — `weapon_mastery` printed twice on Fighter.
const classInfoByIndex = {
    barbarian: BarbarianInfo,
    bard: BardicInfo,
    cleric: ChannelDivinity,
    druid: DruidInfo,
    fighter: FighterInfo,
    monk: MonkInfo,
    ranger: RangerInfo,
    rogue: RogueInfo,
    sorcerer: SorcererInfo,
    warlock: WarlockInfo,
};

/**
 * Component to display the level progression with a selector
 */
function PlayerClass2024LevelProgression({ playerClass, shownLevel, shownMajor, onShowLevel }) {
    if (!playerClass.class_levels) {
        return null;
    }

    return (
        <div className="level-progression-embedded class2024-level-progression-embedded">
            <h4>Level Progression</h4>
            {/* Level Selector */}
            <div className="level-selector class2024-level-selector">
                <b>Select Level:</b>&nbsp;
                {playerClass.class_levels.map((level) => (
                    <button
                        key={level.level}
                        className={`btn btn-sm ${shownLevel === level.level ? 'btn-primary' : 'btn-outline-secondary'} class2024-level-selector-btn`}
                        onClick={() => onShowLevel(level.level)}
                    >
                        {level.level}
                    </button>
                ))}
            </div>

            {/* Show features for selected level */}
            <SelectedLevelView playerClass={playerClass} shownLevel={shownLevel} shownMajor={shownMajor} />
        </div>
    );
}

/**
 * Component to display features for a selected level
 */
function SelectedLevelView({ playerClass, shownLevel, shownMajor }) {
    const selectedLevel = playerClass.class_levels.find(l => l.level === shownLevel);

    if (!selectedLevel) {
        return null;
    }

    // Collect all features up to this level
    const allFeatures = [];
    for (let i = 0; i < playerClass.class_levels.length; i++) {
        if (playerClass.class_levels[i].level <= shownLevel && playerClass.class_levels[i].features) {
            playerClass.class_levels[i].features.forEach((feature) => {
                // Only show if this is a new feature at this level
                if (feature.level === playerClass.class_levels[i].level) {
                    allFeatures.push({
                        ...feature,
                        sourceLevel: playerClass.class_levels[i].level
                    });
                }
            });
        }
    }

    // Energy and spellcasting are gated behind a major (`required_major`). When the gate is not
    // met, say so instead of hiding the row silently — that is what makes the gate legible.
    const energyMajor = selectedLevel.energy ? selectedLevel.energy.required_major : undefined;
    const shouldShowEnergy = !!selectedLevel.energy && (!energyMajor || energyMajor === shownMajor);

    const spellcastingMajor = selectedLevel.spellcasting ? selectedLevel.spellcasting.required_major : undefined;
    const shouldShowSpellcasting = !!selectedLevel.spellcasting
        && (!spellcastingMajor || spellcastingMajor === shownMajor);

    const ClassInfoRenderer = classInfoByIndex[playerClass.index];

    return (
        <div className="selected-level-features">
            <b>Proficiency:</b> +{selectedLevel.proficiency_bonus}<br />
            {/* Feats */}
             <Feats2024 level={selectedLevel.level} />
            {/* Extra Attacks */}
             <ExtraAttacks level={selectedLevel} />
            {/* Per-class stats - exactly one renderer, selected by class index */}
             {ClassInfoRenderer && <ClassInfoRenderer level={selectedLevel} />}
            {/* class_specific: arcane recovery / magical secrets */}
             <ClassSpecificInfo level={selectedLevel} />
            {/* Level-level choice counts (Fighting Styles) */}
             <FeatureSpecificInfo featureSpecific={selectedLevel.feature_specific} />
            {/* Energy Info - gated behind its required major */}
             {!shouldShowEnergy && energyMajor && (
                 <div><b>Requires:</b>&nbsp;{energyMajor}<br /></div>
             )}
             {shouldShowEnergy && <EnergyInfo energy={selectedLevel.energy} />}
            {/* Spellcasting Info - gated behind its required major */}
             {!shouldShowSpellcasting && spellcastingMajor && (
                 <div><b>Requires:</b>&nbsp;{spellcastingMajor}<br /></div>
             )}
              <br />
             {shouldShowSpellcasting && <SpellcastingInfo spellcasting={selectedLevel.spellcasting} />}
            {allFeatures.map((feature) => (
                <div key={`${feature.name}-${feature.sourceLevel}`} className="feature-item class2024-feature-item">
                    <b>Level {feature.sourceLevel}: {feature.name}:</b>&nbsp;
                    {feature.type === 'subclass_feature' && (
                        <span className="subclass-badge">(Subclass)</span>
                    )}
                    {feature.description && (
                        <span dangerouslySetInnerHTML={renderHtmlContent(feature.description)} />
                    )}
                </div>
            ))}
        </div>
    );
}

export default PlayerClass2024LevelProgression;