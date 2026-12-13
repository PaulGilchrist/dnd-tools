import { renderHtmlContent } from '../../utils/htmlUtils';
import { getClasses, formatAreaOfEffect } from '../../utils/spellUtils';
import { asLabel } from '../../utils/fieldFormatters';
import SpellDcInfo from './SpellDcInfo';
import SpellScalingInfo from './SpellScalingInfo';

/**
 * SpellDetails - Renders the expanded body of a spell card
 * Extracted from SpellCard
 */
function SpellDetails({ spell }) {
    // Bug A3: the two rule versions store this differently and the old template produced
    // "5-foot-radius foot" on every 2024 spell.
    const areaOfEffectText = formatAreaOfEffect(spell.areaOfEffect);

    const renderComponents = () => {
        if (!spell.components) {
            return null;
        }
        
        if (typeof spell.components === 'string') {
            // A whitespace-only string is absent for display — never let the label dangle.
            return spell.components.trim() ? spell.components : null;
        }
        
        if (Array.isArray(spell.components) && spell.components.length > 0) {
            const componentMap = {
                'V': 'Verbal',
                'S': 'Somatic',
                'M': 'Material'
            };
            
            return spell.components.map((component) => (
                <span key={component} className="component-badge">
                    {componentMap[component] || component}
                </span>
            ));
        }
        
        return null;
    };

    // Tidy-up 21/22: compute row content once so the Components:/Classes: labels can be
    // skipped whole when the field is absent/empty (jallarsi's Storm of Radiance carries
    // no components and no classes — the labels used to dangle over nothing).
    const componentsContent = renderComponents();
    const classesText = getClasses(spell);

    const renderDamage = () => {
        if (!spell.damage) {
            return null;
        }

        // The damage maps are rendered by SpellScalingInfo, not here — building an HTML string from
        // a template made it untestable without mounting React.
        const types = [
            spell.damage.damage_type,
            spell.damage.damage_type_primary,
            spell.damage.damage_type_secondary,
        ].filter(Boolean);

        if (types.length === 0 && !spell.damage.damage_dice_primary) return null;

        // Four spells per version carry the base dice alongside the combined type string.
        const dice = [spell.damage.damage_dice_primary, spell.damage.damage_dice_secondary]
            .filter(Boolean)
            .join(' + ');

        return (
            <div>
                {dice && (
                    <div>
                        <b>Damage:</b>&nbsp;{dice}<br />
                    </div>
                )}
                {types.length > 0 && (
                    <div>
                        <b>Damage Type:</b>&nbsp;{types.join(', ')}<br />
                    </div>
                )}
            </div>
        );
    };

    const renderHigherLevel = () => {
        if (!spell.higherLevel) {
            return null;
        }

        if (typeof spell.higherLevel === 'string') {
            return (
                <div>
                    <br /><b>At higher levels.</b>&nbsp;{spell.higherLevel}<br />
                </div>
            );
        }

        if (Array.isArray(spell.higherLevel) && spell.higherLevel.length > 0) {
            return (
                <div>
                    <br /><b>At higher levels.</b>&nbsp;
                    {spell.higherLevel.map((levelText) => (
                        <div key={levelText}>{levelText}</div>
                    ))}
                </div>
            );
        }

        return null;
    };

    return (
        <div className="card-body">
            <div className="card-text">
                <div className="stats">
                    <div>
                        <b>Casting Time:</b>&nbsp;{spell.castingTime}<br />
                        <b>Range:</b>&nbsp;{spell.range}<br />
                        {componentsContent && (
                            <>
                                <b>Components:</b>&nbsp;{componentsContent}
                                {spell.material && (
                                    <span>({spell.material})</span>
                                )}<br />
                            </>
                        )}
                        <b>Duration:</b>&nbsp;{spell.concentration && (
                            <span>Concentration,&nbsp;</span>
                        )}{spell.duration}<br />
                    </div>
                    <div>
                        {classesText && (
                            <>
                                <b>Classes:</b>&nbsp;{classesText}<br />
                            </>
                        )}
                        {spell.subclasses && spell.subclasses.length > 0 && (
                            <div><b>Subclasses:</b>&nbsp;{spell.subclasses.join(', ')}<br /></div>
                        )}
                        {areaOfEffectText && (
                            <div><b>Area of Effect:</b>&nbsp;{areaOfEffectText}<br /></div>
                        )}
                        {spell.attackType && (
                            <div><b>Attack:</b>&nbsp;{asLabel(spell.attackType)}<br /></div>
                        )}
                        {spell.travelMode && (
                            <div><b>Travel:</b>&nbsp;{asLabel(spell.travelMode)}<br /></div>
                        )}
                        <SpellDcInfo spell={spell} />
                        <SpellScalingInfo spell={spell} />
                        {renderDamage()}
                        {spell.savingThrow && (
                            <div><b>Saving Throw:</b>&nbsp;{spell.savingThrow}<br /></div>
                        )}
                        {spell.statusEffects && spell.statusEffects.length > 0 && (
                            <div><b>Status Effects:</b>&nbsp;{spell.statusEffects.join(', ')}<br /></div>
                        )}
                    </div>
                </div>

                <hr />

                {spell.description && spell.description.length > 0 && spell.description.map((desc) => (
                    <div key={desc}>
                        <span dangerouslySetInnerHTML={renderHtmlContent(desc)} />
                    </div>
                ))}

                {renderHigherLevel()}
            </div>
        </div>
    );
}

export default SpellDetails;
