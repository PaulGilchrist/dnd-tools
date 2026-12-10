import { useState, useEffect } from 'react';
import SpellDetails from './SpellDetails';
import CategoryBadge from './CategoryBadge';
import { getLevelText, getSpellLevelTier } from '../../utils/spellUtils';

/**
 * SpellCard component - Displays spell details
 * Works with normalized spell data from both 5e and 2024 versions
 * @param {object} spell - The normalized spell data object
 * @param {boolean} expand - Whether the card should be initially expanded
 * @param {function} onExpand - Callback when expand/collapse is toggled
 * @param {function} onKnownChange - Callback when known status changes
 * @param {function} onPreparedChange - Callback when prepared status changes
 */
function SpellCard({ spell, expand, onExpand, onKnownChange, onPreparedChange, onBookmarkChange }) {
    const [isExpanded, setIsExpanded] = useState(expand);

    useEffect(() => {
        if (expand !== isExpanded) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setIsExpanded(expand);
        }
    }, [expand, isExpanded]);

    const toggleDetails = () => {
        setIsExpanded(!isExpanded);
        onExpand(!isExpanded);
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
                <div
                    role="button"
                    tabIndex={0}
                    aria-expanded={isExpanded}
                    onClick={toggleDetails}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggleDetails();
                        }
                    }}
                >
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
