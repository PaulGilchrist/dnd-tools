import { renderHtmlContent } from '../../../utils/htmlUtils';
import { cardToggleProps } from '../../../utils/cardToggleProps';
import { asLabel } from '../../../utils/fieldFormatters';
import { formatAbilityIncreaseAmount } from '../../../utils/raceUtils';
import { slugify } from '../../../utils/slug';
import CategoryBadge from '../../common/CategoryBadge';
import RangeEffects from '../../common/RangeEffects';
import '../../common/index.css';

function Feat2024({ feat, expand, onExpand }) {
    const isExpanded = !!expand;

    const toggleDetails = () => {
        // Optional-call guard (F8 class, 2026-12-13 wave 2; wave 1 Feat precedent):
        // onExpand is a parent notification and may be omitted — an unguarded call
        // threw TypeError on header click. Fully controlled card (isExpanded =
        // !!expand prop), so a prop-less click is a silent no-op — expansion stays
        // parent-driven.
        onExpand?.(!isExpanded);
    };

    if (!feat) {
        return null;
    }

    const renderPrerequisites = (prereq) => {
        if (!prereq) return null;

        const parts = [];
        
        if (prereq.level) {
            parts.push(`Level ${prereq.level}+`);
        }
        
        if (prereq.ability_scores && prereq.ability_scores.length > 0) {
            prereq.ability_scores.forEach((abs) => {
                parts.push(`${abs.name} ${abs.minimum}+`);
            });
        }
        
        if (prereq.feature) {
            parts.push(prereq.feature);
        }
        
        if (prereq.armor_training) {
            parts.push(prereq.armor_training);
        }
        
        if (prereq.weapon_training) {
            parts.push(prereq.weapon_training);
        }

        return parts.join(' & ');
    };

    return (
        <div className={`card ${isExpanded ? 'active' : ''}`} id={slugify(feat.name)}>
            {/* Shared keyboard-toggle contract (cardToggleProps) — whole-header variant. */}
            <div className="card-header clickable" {...cardToggleProps(isExpanded, toggleDetails)}>
                <div className="card-title">
                    {feat.name.replace(/_/g, ' ')}
                    {feat.repeatable && <span className="repeatable-badge">Repeatable</span>}
                </div>
                <div className="card-subtitle">{feat.type}</div>
            </div>
            {isExpanded && (
                <div className="card-body">
                    <div className="card-text">
                        {feat.description && (
                            <div 
                                                             className="description"
                                                             dangerouslySetInnerHTML={renderHtmlContent(feat.description)}
                                                          />
                        )}
                        
                        {feat.prerequisites && (
                            <div>
                                <b>Prerequisites:</b> {renderPrerequisites(feat.prerequisites)}
                            </div>
                        )}
                        
                        {feat.benefits && feat.benefits.length > 0 && (
                            <div className="benefits-list">
                                <b>Benefits:</b>
                                <ul>
                                    {feat.benefits.map((benefit) => {
                                        // Most benefits are `{ name, description, type }`; three on the
                                        // Alert feat are plain strings with no type to badge.
                                        const key = typeof benefit === 'string'
                                            ? benefit
                                            : (benefit.name || benefit.description);
                                        return typeof benefit === 'string'
                                            ? <li key={key}>{benefit}</li>
                                            : (
                                                <li key={key}>
                                                    <b>{benefit.name}:</b> {benefit.description}
                                                    {benefit.type && (
                                                        <CategoryBadge
                                                            label={asLabel(benefit.type)}
                                                            tone="feat-type"
                                                        />
                                                    )}
                                                </li>
                                            );
                                    })}
                                </ul>
                            </div>
                        )}

                        {feat.ability_score_increase && (
                            <div className="ability-score-increase">
                                <b>Ability Score Increase:</b>
                                {feat.ability_score_increase.scores?.map((score) => (
                                    <span key={score} className="ability-score-item">
                                        {/* `amount` is the string 'variable' on Ability Score
                                            Improvement; printing "+variable" reads as a bug. */}
                                        &nbsp;{score} {formatAbilityIncreaseAmount(feat.ability_score_increase.amount)}
                                    </span>
                                ))}
                                {feat.ability_score_increase.max_value !== undefined && (
                                    <span>&nbsp;(max {feat.ability_score_increase.max_value})</span>
                                )}
                            </div>
                        )}
                        <RangeEffects rangeEffects={feat.rangeEffects} />

                        {feat.tags && feat.tags.length > 0 && (
                              <div className="tags-container">
                                {feat.tags.map((tag) => (
                                      <span key={tag} className="tag-item">
                                        {tag.replace(/_/g, ' ')}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default Feat2024;
