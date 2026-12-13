import { useState, useEffect } from 'react';
import { renderHtmlContent } from '../../utils/htmlUtils';
import { cardToggleProps } from '../../utils/cardToggleProps';
import CategoryBadge from './CategoryBadge';
import MagicItemTables from './MagicItemTables';
import MagicItemArtifact from './MagicItemArtifact';
import MagicItemTraits from './MagicItemTraits';
import MagicItemStats from './MagicItemStats';

/**
 * Common MagicItemCard component - Displays magic item details
 * Works with normalized magic item data from both 5e and 2024 versions
 * @param {object} magicItem - The normalized magic item data object
 * @param {boolean} expand - Whether the card should be initially expanded
 * @param {function} [onExpand] - Optional callback when expand/collapse is toggled
 *   (F8 class guard 2026-12-13: a header click with the prop omitted is a local
 *   toggle only — the parent notification is skipped, never thrown)
 * @param {function} onBookmarkChange - Callback when bookmark status changes
 * @param {object} sectionRenderers - Optional 2024-specific section renderers
 */
function MagicItemCard({ magicItem, expand, onExpand, onBookmarkChange, sectionRenderers }) {
    const [isExpanded, setIsExpanded] = useState(expand);

      // Update local state when prop changes
    useEffect(() => {
        if (expand !== isExpanded) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setIsExpanded(expand);
           }
       }, [expand, isExpanded]);

    const toggleDetails = () => {
        setIsExpanded(!isExpanded);
        // Optional-call guard (F8 class, 2026-12-13 wave 1; MonsterCard run1#44 /
        // AbilityScore run1#69 precedent): onExpand is a parent notification and
        // may be omitted — an unguarded call threw TypeError on header click.
        // Semi-controlled card (useState + prop-sync effect), so the local toggle
        // still flips isExpanded; a prop-less click just doesn't notify the parent.
        onExpand?.(!isExpanded);
       };

    const handleCheckboxChange = (e) => {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
        onBookmarkChange(magicItem.index, e.target.checked);
       };

    const handleLabelClick = (e) => {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
       };

    if (!magicItem) {
        return null;
       }

    return (
           <div className={`card w-100 ${isExpanded ? 'active' : ''}`} id={magicItem.index} data-item-index={magicItem.index}>
               <div className="card-header clickable">
                   {/* Shared keyboard-toggle contract (cardToggleProps) — the
                       origin of the pattern; behavior unchanged. */}
                   <div {...cardToggleProps(isExpanded, toggleDetails)}>
                       <div className="card-title">{magicItem.name}</div>
                       <div>
                           <span className="card-badges">
                               <CategoryBadge label={magicItem.type} tone="magic-item-type" />
                               <CategoryBadge label={magicItem.rarity} tone="magic-item-rarity" />
                               {magicItem.requiresAttunement && (
                                   <CategoryBadge label="Attunement" tone="magic-item-attunement" />
                               )}
                           </span>
                           {magicItem.subtype && (
                               <span>, {magicItem.subtype}</span>
                           )}
                       </div>
                   </div>
                   <div className="form-check">
                       <input 
                          className="form-check-input" 
                          type="checkbox" 
                          id={`bookmarked-${magicItem.index}`}
                          checked={magicItem.bookmarked || false}
                          onChange={handleCheckboxChange}
                       />
                       <label 
                          className="form-check-label" 
                          htmlFor={`bookmarked-${magicItem.index}`}
                          onClick={handleLabelClick}
                       >
                          Bookmarked
                       </label>
                   </div>
               </div>

               {isExpanded && (
                   <div className="card-body">
                       <div className="card-text">
                           {/* Description */}
                           {magicItem.description && (
                               <div>
                                   <b>Description:</b><br />
                                   <div dangerouslySetInnerHTML={renderHtmlContent(magicItem.description)} />
                               </div>
                           )}

                           {/* Subtype for 5e */}
                           {magicItem.subtype && (
                               <div>
                                   <b>Subtype:</b>&nbsp;{magicItem.subtype}<br />
                               </div>
                           )}

                           {/* 2024-specific section renderers */}
                           {sectionRenderers && (
                               <>
                                   {sectionRenderers.AttunementRequirements && <sectionRenderers.AttunementRequirements magicItem={magicItem} />}
                                   {sectionRenderers.ChargeSystem && <sectionRenderers.ChargeSystem magicItem={magicItem} />}
                                   {sectionRenderers.SpellCasting && <sectionRenderers.SpellCasting magicItem={magicItem} />}
                                   {sectionRenderers.Damage && <sectionRenderers.Damage magicItem={magicItem} />}
                                   {sectionRenderers.SavingThrows && <sectionRenderers.SavingThrows magicItem={magicItem} />}
                                   {sectionRenderers.Bonuses && <sectionRenderers.Bonuses magicItem={magicItem} />}
                                   {sectionRenderers.AdvantageDisadvantage && <sectionRenderers.AdvantageDisadvantage magicItem={magicItem} />}
                                   {sectionRenderers.Conditions && <sectionRenderers.Conditions magicItem={magicItem} />}
                                   {sectionRenderers.ResistancesImmunities && <sectionRenderers.ResistancesImmunities magicItem={magicItem} />}
                                   {sectionRenderers.Curse && <sectionRenderers.Curse magicItem={magicItem} />}
                                   {sectionRenderers.Sentience && <sectionRenderers.Sentience magicItem={magicItem} />}
                                   {sectionRenderers.Duration && <sectionRenderers.Duration magicItem={magicItem} />}
                                   {sectionRenderers.ActionTypes && <sectionRenderers.ActionTypes magicItem={magicItem} />}
                                   {sectionRenderers.Properties && <sectionRenderers.Properties magicItem={magicItem} />}
                               </>
                           )}

                           {/* Plan 06 blocks. Rendered unconditionally — there is one magic-item dataset, so
                           these do not depend on `sectionRenderers` being passed. */}
                           <MagicItemStats magicItem={magicItem} />
                           <MagicItemTables magicItem={magicItem} />
                           <MagicItemArtifact artifactProperties={magicItem.artifactProperties} />
                           <MagicItemTraits magicItem={magicItem} />
                       </div>
                   </div>
               )}
           </div>
       );
}

export default MagicItemCard;