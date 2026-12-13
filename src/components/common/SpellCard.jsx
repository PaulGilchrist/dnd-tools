import SpellDetails from './SpellDetails';
import CategoryBadge from './CategoryBadge';
import { cardToggleProps } from '../../utils/cardToggleProps';
import { getLevelText, getSpellLevelTier } from '../../utils/spellUtils';

/**
 * SpellCard component - Displays spell details
 * Works with normalized spell data from both 5e and 2024 versions
 * @param {object} spell - The normalized spell data object
 * @param {boolean} expand - Whether the card is expanded — the single source of
 *   truth (fully controlled); a header click only notifies via onExpand
 * @param {function} onExpand - Callback when expand/collapse is toggled
 * @param {function} onKnownChange - Callback when known status changes
 * @param {function} onPreparedChange - Callback when prepared status changes
 */
function SpellCard({ spell, expand, onExpand, onKnownChange, onPreparedChange, onBookmarkChange }) {
    // Fully controlled expansion — the blessed lane-card pattern (PlayerClass2024
    // / rules-lane family, per the resolved dual-expansion bug-class doc):
    // `expand` is the single source of truth. The former hybrid (local useState +
    // prop-sync effect) let a header click set local state that the sync effect
    // immediately reset to the stale `expand` prop — the local toggle was a no-op
    // unless the parent fed the prop back (run1#153).
    const isExpanded = !!expand;

    const toggleDetails = () => {
        // Optional-call guard (AbilityScore run1#69 precedent): onExpand is a
        // parent notification and may be omitted — a prop-less click is a silent
        // no-op, expansion stays parent-driven.
        onExpand?.(!isExpanded);
    };

    const toggleKnown = () => {
        const newKnown = !spell.known;

        if (newKnown === false && spell.prepared === true) {
            onPreparedChange(spell.index, false);
        }

        onKnownChange(spell.index, newKnown);
    };

    const togglePrepared = () => {
        const newPrepared = !spell.prepared;
        onPreparedChange(spell.index, newPrepared);
    };

    const toggleBookmarked = () => {
        onBookmarkChange(spell.index, !spell.bookmarked);
    };

    if (!spell) {
        return null;
    }

    return (
        <div className={`card w-100 ${isExpanded ? 'active' : ''}`} id={spell.index}>
            <div className="card-header clickable">
                {/* Shared keyboard-toggle contract (cardToggleProps) — the
                    origin of the pattern; behavior unchanged. */}
                <div {...cardToggleProps(isExpanded, toggleDetails)}>
                    <div className="card-title">{spell.name}</div>
                    <CategoryBadge label={getLevelText(spell.level)} tone={getSpellLevelTier(spell.level)} />{' '}
                    <i>{spell.school && spell.school.toLowerCase()}</i>
                    {spell.ritual && (
                        <span> (ritual)</span>
                    )}<br />
                </div>
                <div>
                    <div className="form-check">
                        <input
                            className="form-check-input"
                            type="checkbox"
                            id={`bookmarked-${spell.index}`}
                            name="bookmarked"
                            checked={spell.bookmarked || false}
                            onChange={(e) => { e.stopPropagation(); toggleBookmarked(); }}
                        />
                        <label className="form-check-label" htmlFor={`bookmarked-${spell.index}`}>
                            Bookmarked
                        </label>
                    </div>
                    <div className="form-check">
                        <input 
                            className="form-check-input" 
                            type="checkbox" 
                            id={`prepared-${spell.index}`}
                            name="prepared"
                            disabled={spell.known !== true}
                            checked={spell.prepared || false}
                            onChange={(e) => { e.stopPropagation(); togglePrepared(); }}
                        />
                        <label className="form-check-label" htmlFor={`prepared-${spell.index}`}>
                            Prepared
                        </label>
                    </div>
                    <div className="form-check">
                        <input 
                            className="form-check-input" 
                            type="checkbox" 
                            id={`known-${spell.index}`}
                            name="known"
                            checked={spell.known || false}
                            onChange={(e) => { e.stopPropagation(); toggleKnown(); }}
                        />
                        <label className="form-check-label" htmlFor={`known-${spell.index}`}>
                            Known
                        </label>
                    </div>
                </div>
            </div>

            {isExpanded && (
                <SpellDetails spell={spell} />
            )}
        </div>
    );
}

export default SpellCard;
