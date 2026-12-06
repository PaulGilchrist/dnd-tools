import React from 'react';
import { classHasSpellcasting } from '../../../../utils/classUtils';
import { ChoiceInfo } from '../../../common/FieldInfoVariants';
import './PlayerClass2024CoreTraits.css';

// The data carries three near-identically-named keys for this one concept, and every class has
// exactly one of them:
//   skill_proficiency_choices  Barbarian, Bard, Druid
//   skill_proficiencies_choices Cleric
//   skill_proficiencies         Fighter, Monk, Paladin, Ranger, Rogue, Sorcerer, Warlock, Wizard
// One row, first key present. The duplication is flagged upstream rather than shown as three labels.
const SKILL_PROFICIENCY_KEYS = [
    'skill_proficiency_choices',
    'skill_proficiencies_choices',
    'skill_proficiencies',
];

/**
 * Component to display the core traits of a player class
 */
function PlayerClass2024CoreTraits({ playerClass }) {
    if (!playerClass) {
        return null;
    }

    // hit_point_die arrives as a string ("12") in the current data; the number branch is kept so a
    // future upstream change to a raw number keeps working.
    const formatHitDie = (hitPointDie) => {
        if (!hitPointDie) return '';
        if (typeof hitPointDie === 'string') {
            return hitPointDie;
        }
        return `d${hitPointDie}`;
    };

    // Format saving_throw_proficiencies: now an array, so join with ", "
    const formatSavingThrows = (savingThrows) => {
        if (!savingThrows || savingThrows.length === 0) return '';
        return savingThrows.join(', ');
    };

    const hasLanguages = Array.isArray(playerClass.languages) && playerClass.languages.length > 0;
    const skillProficiencyLine = SKILL_PROFICIENCY_KEYS
        .map((key) => playerClass[key])
        .find((value) => value);

    return (
        <div className="core-traits-embedded class2024-core-traits-embedded">
            <h5>Core Traits</h5>
            {playerClass.primary_ability && (
                <div>
                    <b>Primary Ability:</b>&nbsp;{playerClass.primary_ability}
                </div>
            )}
            {playerClass.hit_point_die && (
                <div>
                    <b>Hit Die:</b>&nbsp;{formatHitDie(playerClass.hit_point_die)}
                </div>
            )}
            {playerClass.saving_throw_proficiencies && playerClass.saving_throw_proficiencies.length > 0 && (
                <div>
                    <b>Saving Throw Proficiencies:</b>&nbsp;{formatSavingThrows(playerClass.saving_throw_proficiencies)}
                </div>
            )}
            {skillProficiencyLine && (
                <div>
                    <b>Skill Proficiencies:</b>&nbsp;{skillProficiencyLine}
                </div>
            )}
            {playerClass.weapon_proficiencies && (
                <div>
                    <b>Weapon Proficiencies:</b>&nbsp;{playerClass.weapon_proficiencies}
                </div>
            )}
            {playerClass.armor_training && (
                <div>
                    <b>Armor Training:</b>&nbsp;{playerClass.armor_training}
                </div>
            )}
            {playerClass.tool_proficiencies && (
                <div>
                    <b>Tool Proficiencies:</b>&nbsp;{playerClass.tool_proficiencies}
                </div>
            )}
            {hasLanguages && (
                <div>
                    <b>Languages:</b>&nbsp;{playerClass.languages.join(', ')}
                </div>
            )}
            {playerClass.language_choices && (
                <ChoiceInfo
                    source={playerClass}
                    config={{ field: 'language_choices', label: 'Languages' }}
                />
            )}
            {/* Rendered only where the class actually casts; the 2024 Barbarian does (Path of the
                Wild Heart), so it shows here even though the 5e Barbarian does not. */}
            {classHasSpellcasting(playerClass) && playerClass.spell_casting_ability && (
                <div>
                    <b>Spellcasting Ability:</b>&nbsp;{playerClass.spell_casting_ability}
                </div>
            )}
            {playerClass.starting_equipment && (
                <div>
                    <b>Starting Equipment:</b>&nbsp;{playerClass.starting_equipment}
                </div>
            )}
        </div>
    );
}

export default PlayerClass2024CoreTraits;