import { renderHtmlContent } from '../../utils/htmlUtils';
import { cardToggleProps } from '../../utils/cardToggleProps';

function AbilityScore({ abilityScore, expand, onExpand }) {
    const isExpanded = expand;

    const getSkills = () => {
        if (!abilityScore.skills || abilityScore.skills.length === 0) {
            return '';
        }
        const skills = abilityScore.skills.join(', ');
        return skills;
    };

    const toggleDetails = () => {
        // Optional-call guard (run1#69): onExpand is a parent notification and
        // may be omitted — an unguarded call threw TypeError on header click.
        // Fully controlled card (isExpanded = expand prop, rules-lane family),
        // so a prop-less click is a silent no-op — expansion stays parent-driven.
        onExpand?.(!isExpanded);
    };

    if (!abilityScore) {
        return null;
    }

    const skills = getSkills();

    return (
        /* The card carries id={abilityScore.index} so getElementById(index)
           returns the element that toggles .active — lane-uniform with the
           other expandable lanes (d83b305 pattern; the list wrapper in
           AbilityScores.jsx no longer duplicates it). */
        <div className={`card w-100 ${isExpanded ? 'active' : ''}`} id={abilityScore.index}>
            {/* Shared keyboard-toggle contract (cardToggleProps) — whole-header variant. */}
            <div className="card-header clickable" {...cardToggleProps(isExpanded, toggleDetails)}>
                <div>
                    <span className="card-title">
                        {abilityScore.full_name}
                    </span>
                    <div className="skills-column">
                        {skills && (
                            <span>
                                &nbsp;- {skills}
                            </span>
                        )}
                    </div>
                </div>
            </div>
            {isExpanded && (
                <div className="card-body">
                    <div 
                                            className="card-text"
                                            dangerouslySetInnerHTML={renderHtmlContent(abilityScore.description)}
                                         />
                </div>
            )}
        </div>
    );
}

export default AbilityScore;
