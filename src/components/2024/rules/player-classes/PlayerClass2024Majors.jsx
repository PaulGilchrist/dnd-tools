import { useEffect, useRef } from 'react';
import { scrollIntoView } from '../../../../data/utils';
import { renderHtmlContent } from '../../../../utils/htmlUtils';
import { cardToggleProps } from '../../../../utils/cardToggleProps';
import { getNameString } from '../../../../utils/monsterUtils';
import { SpellSlotsInfo } from '../../../common/FieldInfo';
import { ChoiceGroup } from '../../../common/FieldInfoVariants';
import MajorSpells2024 from './MajorSpells2024';
import WildMagicSurgeTable2024 from './WildMagicSurgeTable2024';
import './PlayerClass2024Majors.css';
import '../../../common/index.css';

/**
 * An all-zero `spellcasting` block (Monk / Warrior of Mercy) is a data artefact: it carries only
 * `spell_type` and would otherwise print a bare "Spells: Known" for a major that grants no slots,
 * no cantrips and no known spells. Q3: render nothing in that case.
 * @param {object} spellcasting
 * @returns {boolean}
 */
const hasSpellcastingData = (spellcasting) => !!spellcasting
    && Object.entries(spellcasting)
        .some(([key, value]) => key !== 'spell_type' && typeof value === 'number' && value > 0);

/**
 * The 2024 "Major Options" (subclass) view.
 *
 * Controlled entirely by the parent's `shownMajor` / `shownLevel` props — the component used to
 * keep a duplicate local `expandedMajor` state that could desync from the prop (issue S2), and it
 * ignored `shownLevel` entirely (issue S1).
 */
function PlayerClass2024Majors({ playerClass, shownMajor, shownLevel, onShowMajor }) {
    // A cold ?index=&major= deep link mounts the card ALREADY with a major expanded. The
    // lane's deep-link scroll targets the CLASS card (PlayerClasses.jsx); firing this
    // effect on that first mount raced it (the PlayerClassLevels precedent) and could land
    // the page mid-card instead of at the 61px navbar offset. Compare against the previous
    // value so the scroll only fires for USER-initiated major changes. A "skip the first
    // run" boolean ref would NOT work — StrictMode's simulated remount preserves refs, so
    // its second effect setup would still scroll.
    const prevShownMajor = useRef(shownMajor);
    useEffect(() => {
        const majorChanged = prevShownMajor.current !== shownMajor;
        prevShownMajor.current = shownMajor;
        if (majorChanged && shownMajor) {
            scrollIntoView(`major-${shownMajor}`);
        }
    }, [shownMajor]);

    if (!playerClass || !playerClass.majors || playerClass.majors.length === 0) return null;

    const toggleMajor = (majorName) => {
        onShowMajor(shownMajor === majorName ? '' : majorName);
    };

    // A character at level N should not see major features gained at a higher level.
    const visibleFeatures = (major) => (major.features || [])
        .filter((feature) => feature.level === undefined || feature.level <= shownLevel);

    return (
        <div className="major-container">
            <h5 className="major-title">Major Options</h5>
            <p className="major-intro">
                At 3rd level, you choose a major path that defines your specialization.
                Each major grants unique features at certain levels.
            </p>

            {playerClass.majors.map((major) => {
                const isExpanded = shownMajor === major.name;
                const features = visibleFeatures(major);

                return (
                    // Repo-wide expanded-card convention: the card root carries `.active` while
                    // its body is mounted (App.css `.card.active>.card-header` paints the
                    // expanded header) — spells/races/monsters/locations/class cards all use it.
                    <div key={major.name} id={`major-${major.name}`} className={`card w-100 major-card ${isExpanded ? 'active' : ''}`}>
                        <div
                            className="card-header clickable major-header"
                            {...cardToggleProps(isExpanded, () => toggleMajor(major.name))}
                        >
                            <div className="major-title-container">
                                <h5>{major.name}</h5>
                                {major.subtitle && (
                                    <div>{major.subtitle}</div>
                                )}
                            </div>
                            {/* no-print: the ▼/▶ expansion-state glyph is meaningless on paper —
                                print.css hides body .no-print (2026-12-11 print-chrome pass). */}
                            <span className="toggle-icon major-toggle-icon no-print">{isExpanded ? '▼' : '▶'}</span>
                        </div>

                        {isExpanded && (
                            <div className="card-body">
                                {major.description && (
                                    <div className="major-description">
                                        <span dangerouslySetInnerHTML={renderHtmlContent(major.description)} />
                                    </div>
                                )}

                                {major.bonus_proficiencies && major.bonus_proficiencies.length > 0 && (
                                    <div>
                                        <b>Bonus Proficiencies:</b>&nbsp;{getNameString(major.bonus_proficiencies)}<br />
                                    </div>
                                )}
                                {typeof major.bonus_skill_proficiencies === 'number' && (
                                    <div>
                                        <b>Bonus Skill Proficiencies:</b>&nbsp;{major.bonus_skill_proficiencies}<br />
                                    </div>
                                )}
                                {typeof major.hit_point_bonus_per_level === 'number' && major.hit_point_bonus_per_level !== 0 && (
                                    <div>
                                        <b>Hit Points per Level:</b>&nbsp;+{major.hit_point_bonus_per_level}<br />
                                    </div>
                                )}
                                {major.skill_proficiencies_choices && (
                                    <ChoiceGroup
                                        source={major}
                                        config={{ field: 'skill_proficiencies_choices', label: 'Skill Proficiencies' }}
                                    />
                                )}
                                {major.spell_casting_ability && (
                                    <div>
                                        <b>Spellcasting Ability:</b>&nbsp;{major.spell_casting_ability}<br />
                                    </div>
                                )}
                                {hasSpellcastingData(major.spellcasting) && (
                                    <SpellSlotsInfo source={major.spellcasting} config={{ maxLevel: 9 }} />
                                )}

                                {features.length > 0 && (
                                    <div className="major-features">
                                        <h6>Features:</h6>
                                        {features.map((feature) => (
                                            <div key={`${feature.name}-${feature.level}`} className="major-feature">
                                                <b>Level {feature.level}: {feature.name}:</b>
                                                {feature.casting_time && (
                                                    <div className="major-feature-casting-time">
                                                        <i>Casting Time:</i>&nbsp;{feature.casting_time}
                                                    </div>
                                                )}
                                                {feature.description && (
                                                    <div className="major-feature-description">
                                                        <span dangerouslySetInnerHTML={renderHtmlContent(feature.description)} />
                                                    </div>
                                                )}
                                                {feature.proficiency_choices && (
                                                    <ChoiceGroup
                                                        source={feature}
                                                        config={{ field: 'proficiency_choices', label: 'Proficiencies' }}
                                                    />
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {major.spells && major.spells.length > 0 && (
                                    <div className="major-spells">
                                        <h6>Subclass Spells:</h6>
                                        <MajorSpells2024 spells={major.spells} />
                                    </div>
                                )}

                                {major.wild_magic_surge_table && (
                                    <WildMagicSurgeTable2024 table={major.wild_magic_surge_table} />
                                )}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

export default PlayerClass2024Majors;
