import RangeEffects from '../common/RangeEffects';
import { cardToggleProps } from '../../utils/cardToggleProps';

function Feat({ feat, expand, onExpand }) {
    const isExpanded = !!expand;

    const toggleDetails = () => {
        // Optional-call guard (F8 class, 2026-12-13 wave 1; AbilityScore run1#69
        // precedent): onExpand is a parent notification and may be omitted — an
        // unguarded call threw TypeError on header click. Fully controlled card
        // (isExpanded = expand prop), so a prop-less click is a silent no-op —
        // expansion stays parent-driven.
        onExpand?.(!isExpanded);
    };

    if (!feat) {
        return null;
    }

    return (
        <div className={`card w-100 ${isExpanded ? 'active' : ''}`} id={feat.index}>
            {/* Shared keyboard-toggle contract (cardToggleProps) — whole-header variant. */}
            <div className="card-header clickable" {...cardToggleProps(isExpanded, toggleDetails)}>
                <div className="card-title">{feat.name}</div>
            </div>
            {isExpanded && (
                <div className="card-body">
                    <div className="card-text">
                        {feat.prerequisite && (
                            <div>
                                <b>Prerequisite</b>: {feat.prerequisite}<br /><br />
                            </div>
                        )}
                        {feat.description && feat.description.map((desc) => (
                            <span key={desc}>
                                {desc}<br /><br />
                            </span>
                        ))}
                        {feat.benefits && feat.benefits.length > 0 && (
                            <ul>
                                {feat.benefits.map((benefit) => (
                                    <li key={benefit}>{benefit}</li>
                                ))}
                            </ul>
                        )}
                        <RangeEffects rangeEffects={feat.rangeEffects} />
                    </div>
                </div>
            )}
        </div>
    );
}

export default Feat;
