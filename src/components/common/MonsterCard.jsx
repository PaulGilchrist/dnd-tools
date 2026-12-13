import { useState, useEffect, useRef } from 'react';
import { renderHtmlContent } from '../../utils/htmlUtils';
import { getMonsterImageUrl } from '../../utils/monsterUtils';
import { cardToggleProps } from '../../utils/cardToggleProps';
import { useEscapeClose } from '../../hooks/useEscapeClose';
import { useOverlayDialog } from '../../hooks/useOverlayDialog';
import MonsterStats from './MonsterStats';
import MonsterAbilityScores from './MonsterAbilityScores';
import MonsterDefenses from './MonsterDefenses';
import MonsterActions from './MonsterActions';
import MonsterReactions from './MonsterReactions';
import MonsterLegendaryActions from './MonsterLegendaryActions';
import MonsterRegionalEffects from './MonsterRegionalEffects';
import MonsterProse from './MonsterProse';
import './Cover.css';
import './MonsterCard.css';

// Whether a regional effects object has any content worth displaying
const hasRegionalEffects = (regionalEffects) =>
    !!(regionalEffects.summary || (regionalEffects.effects && regionalEffects.effects.length > 0) || regionalEffects.usage);

/**
 * The full-screen monster-image overlay — extracted to module level because
 * the run-48 dialog wiring pushed MonsterCard's render past the per-function
 * line cap (the repo's under-cap pattern: module-level helpers). `overlay` is
 * the consumer's useOverlayDialog result — dialogProps (role/aria-modal/ref/
 * Tab-trap) + dismiss (close + focus return to the opener). The close button
 * is the overlay's only focusable: focus lands on it when the overlay opens,
 * Tab wraps inside around it, and its click (or Enter/Space activation)
 * bubbles to the surface's click-to-close dismiss.
 */
function MonsterImageOverlay({ overlay, monster, monsterImage }) {
    return (
        <div className="cover-overlay no-print" {...overlay.dialogProps} aria-label={monster.name} onClick={overlay.dismiss}>
            <button type="button" className="cover-overlay-close" aria-label="Close">
                <i className="fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
            {monsterImage && (
                <img src={monsterImage} alt={monster.name} />
            )}
            {monster.artist && (
                <div className="cover-credit">
                    <i>Artist: {monster.artist}</i>
                </div>
            )}
        </div>
    );
}

/**
 * Common Monster component that works with normalized monster data
 * @param {object} props
 * @param {string} props.cardType - 'outer' or 'inner' card type
 * @param {boolean} props.expand - Whether the card should be initially expanded
 * @param {object} props.monster - The normalized monster data object
 * @param {function} [props.onExpand] - Optional callback when expand/collapse is toggled
 * @param {function} props.onBookmarkChange - Callback when bookmark status changes
 */
function MonsterCard({ cardType = 'outer', expand, monster, onExpand, onBookmarkChange }) {
    const [isExpanded, setIsExpanded] = useState(expand);
    const [imageActive, setImageActive] = useState(false);
    const [monsterImage, setMonsterImage] = useState('');
    const expandRef = useRef(expand);

     // Update local state when prop changes
     useEffect(() => {
        if (expand !== expandRef.current) {
            setIsExpanded(expand);
            expandRef.current = expand;
         }
      }, [expand]);

    // Escape closes the image overlay (backlog 2026-12-10 close-UX item); the
    // listener only lives while the overlay is open. Shared with
    // click-to-close — clears both image states.
    const closeImageOverlay = () => {
        setImageActive(false);
        setMonsterImage('');
    };
    // Dialog contract + focus management (run-48 backlog) wraps the close:
    // dialog semantics, focus-into on open, Tab trap, focus return on dismiss.
    const overlay = useOverlayDialog(imageActive, closeImageOverlay);
    useEscapeClose(imageActive, overlay.dismiss);

    const toggleDetails = (e) => {
        e.stopPropagation();
        setIsExpanded(!isExpanded);
        // Optional-call guard (run1#44): onExpand is a parent notification and
        // may be omitted — an unguarded call threw TypeError on header click.
        // Pattern matches the codebase's optional-callback guards (e.g.
        // MagicItems2024FilterForm onFilterChange?.(…)).
        onExpand?.(!isExpanded);
     };

    const handleCheckboxChange = (e) => {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
        if (monster) {
            onBookmarkChange(monster.index, e.target.checked);
         }
      };

    const handleLabelClick = (e) => {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
     };

    if (!monster) {
        return null;
     }

     // Handle image modal
    const handleImageClick = (e) => {
        e.stopPropagation();
        if (monster) {
            overlay.rememberOpener(e);
            setMonsterImage(getMonsterImageUrl(monster.index));
            setImageActive(true);
        }
    };

    return (
         <>
             {imageActive && (
                 <MonsterImageOverlay overlay={overlay} monster={monster} monsterImage={monsterImage} />
             )}
             <div className={`card w-100 ${isExpanded ? 'active' : ''} ${cardType === 'inner' ? 'inner' : ''}`} id={monster.index}>
                 <div className="card-header clickable">
                     {/* Shared keyboard-toggle contract (cardToggleProps): the
                         inner toggle div keeps its own onClick (toggleDetails
                         stopPropagations) and gains role/tabIndex/aria +
                         Enter/Space — the SpellCard/MagicItemCard pattern. */}
                     <div {...cardToggleProps(isExpanded, toggleDetails)}>
                         <div className="card-title">{monster.name}</div>
                         <i>
                             {/* Type guard (run1#44): type is optional on normalized
                                 monsters — an unguarded toLowerCase() threw TypeError
                                 and crashed the render. Absent fields are skipped the
                                 way the sibling below (subtype) does; the leading
                                 space rides inside the fragment so "Small" never
                                 dangles a blank. */}
                             {monster.size}{monster.type && ` ${monster.type.toLowerCase()}`}
                             {monster.subtype && monster.subtype !== monster.type && (
                                 <span> ({monster.subtype})</span>
                             )}, {monster.alignment}
                         </i><br />
                     </div>
                     {cardType !== 'inner' && (
                         <div className="form-check">
                             <input
                                className="form-check-input"
                                type="checkbox"
                                id={`bookmarked-${monster.index}`}
                                checked={monster.bookmarked || false}
                                onChange={handleCheckboxChange}
                             />
                             <label
                                className="form-check-label"
                                htmlFor={`bookmarked-${monster.index}`}
                                onClick={handleLabelClick}
                             >
                                Bookmarked
                             </label>
                         </div>
                     )}
                 </div>

                 {isExpanded && (
                     <div className="card-body">
                         <div className="card-text">
                             <MonsterStats monster={monster} handleImageClick={handleImageClick} />
                             <hr />
                             <MonsterAbilityScores monster={monster} />
                             <hr />
                             <MonsterDefenses monster={monster} />
                             <hr />
                             {monster.traits && monster.traits.length > 0 && (
                                 <>
                                     <MonsterActions monster={monster} sectionType="traits" />
                                     <hr />
                                 </>
                             )}
                             {monster.actions && monster.actions.length > 0 && (
                                 <>
                                     <div>
                                         <h5>Actions</h5>
                                     </div>
                                     <MonsterActions monster={monster} sectionType="actions" />
                                 </>
                             )}
                             {monster.bonusActions && monster.bonusActions.length > 0 && (
                                 <div>
                                     <hr />
                                     <div>
                                         <h5>Bonus Actions</h5>
                                     </div>
                                     <MonsterActions monster={monster} sectionType="bonusActions" />
                                 </div>
                             )}
                             {monster.reactions && monster.reactions.length > 0 && (
                                 <div>
                                     <hr />
                                     <div>
                                         <h5>Reactions</h5>
                                     </div>
                                     <MonsterReactions monster={monster} />
                                 </div>
                             )}
                             {monster.legendaryActions && monster.legendaryActions.length > 0 && (
                                 <div>
                                     <hr />
                                     <div>
                                         <h5>Legendary Actions</h5>
                                     </div>
                                     <MonsterLegendaryActions monster={monster} />
                                 </div>
                             )}
                             {monster.lairActions && monster.lairActions.actions && monster.lairActions.actions.length > 0 && (
                                 <div>
                                     <hr />
                                     <div>
                                         <h5>{monster.lairActions.isProse ? 'Lair' : 'Lair Actions'}</h5>
                                     </div>
                                     <div>
                                         {monster.lairActions.summary && (
                                             <span dangerouslySetInnerHTML={renderHtmlContent(monster.lairActions.summary)} />
                                         )}
                                         <br />
                                         {/* Bug B7: these used to be flattened to bare description
                                          strings, discarding damage dice, dc_success (57), zone
                                          (26) and rescue_check (2). Plain strings (the legacy
                                          shape) still render as prose. */}
                                          <MonsterActions monster={monster} sectionType="lairActions" />
                                         {monster.lairActions.usage && (
                                             <div>
                                                 <span dangerouslySetInnerHTML={renderHtmlContent(monster.lairActions.usage)} />
                                                 <br />
                                             </div>
                                         )}
                                     </div>
                                 </div>
                             )}
                             {monster.regionalEffects && hasRegionalEffects(monster.regionalEffects) && (
                                 <div>
                                     <hr />
                                     <MonsterRegionalEffects monster={monster} />
                                 </div>
                             )}
                              <MonsterProse monster={monster} />
                         </div>
                     </div>
                 )}
             </div>
         </>
     );
}

export default MonsterCard;