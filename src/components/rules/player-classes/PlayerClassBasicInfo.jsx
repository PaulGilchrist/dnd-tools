import { renderHtmlContent } from '../../../utils/htmlUtils';
import { classHasSpellcasting } from '../../../utils/classUtils';
import { ChoiceGroup, ChoiceInfo } from '../../common/FieldInfoVariants';

function PlayerClassBasicInfo({ playerClass, getNameString }) {
    if (!playerClass) return null;

    const proficiencyChoices = playerClass.proficiency_choices || [];
    // Bard carries two choices and Monk three; the old code rendered only the first.
    const choiceLabel = proficiencyChoices.length > 1 ? 'Proficiency Choices' : 'Proficiencies';
    const hasLanguages = Array.isArray(playerClass.languages) && playerClass.languages.length > 0;

    return (
        <div>
            <span dangerouslySetInnerHTML={renderHtmlContent(playerClass.description)} /><br /><br />
            <b>Hit Die:</b>&nbsp;d{playerClass.hit_die}<br />

            {playerClass.proficiencies && playerClass.proficiencies.length > 0 && (
                <div>
                    <b>Proficiencies:</b>&nbsp;{getNameString(playerClass.proficiencies)}<br />
                </div>
            )}

            {proficiencyChoices.length > 0 && (
                <ChoiceGroup
                    source={playerClass}
                    config={{ field: 'proficiency_choices', label: choiceLabel }}
                />
            )}

            {playerClass.saving_throws && playerClass.saving_throws.length > 0 && (
                <div>
                    <b>Saving Throws:</b>&nbsp;{getNameString(playerClass.saving_throws)}<br />
                </div>
            )}

            {hasLanguages && (
                <div>
                    <b>Languages:</b>&nbsp;{getNameString(playerClass.languages)}<br />
                </div>
            )}

            {playerClass.language_choices && (
                <ChoiceInfo
                    source={playerClass}
                    config={{ field: 'language_choices', label: 'Languages' }}
                />
            )}

            {/* The data carries a placeholder value on classes that never cast; only show it
                where the class actually has spellcasting (see classHasSpellcasting). */}
            {classHasSpellcasting(playerClass) && playerClass.spell_casting_ability && (
                <div>
                    <b>Spellcasting Ability:</b>&nbsp;{playerClass.spell_casting_ability}<br />
                </div>
            )}

            <b>Starting Wealth:</b>&nbsp;{playerClass.starting_wealth}<br />
        </div>
    );
}

export default PlayerClassBasicInfo;
