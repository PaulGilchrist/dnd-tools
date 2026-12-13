/**
 * One equipment card: header, bookmark checkbox, and the expandable detail body.
 *
 * The category blocks themselves live in EquipmentCategoryDetails.jsx.
 */
import CategoryDetails, { ItemDescription, ItemSpecial } from './EquipmentCategoryDetails';
import { cardToggleProps } from '../../utils/cardToggleProps';

function EquipmentItem({ equipmentItem, expand, onExpand, onBookmarkChange, ruleVersion }) {
    const isExpanded = expand;

    const toggleDetails = () => {
        // Optional-call guard (F8 class, 2026-12-13 wave 2; wave 1 Feat precedent):
        // onExpand is a parent notification and may be omitted — an unguarded call
        // threw TypeError on header click. Fully controlled card (isExpanded = expand
        // prop), so a prop-less click is a silent no-op — expansion stays parent-driven.
        onExpand?.(!isExpanded);
    };

    const handleCheckboxChange = (e) => {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
        onBookmarkChange(equipmentItem.index, e.target.checked);
    };

    const handleLabelClick = (e) => {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
    };

    if (!equipmentItem) return null;

    const weaponRange = equipmentItem.weapon_range?.toLowerCase().replace('meele', 'melee');

    return (
        <div className={`card w-100 ${isExpanded ? 'active' : ''}`} id={equipmentItem.index}>
            <div className="card-header clickable">
                {/* Shared keyboard-toggle contract (cardToggleProps) — same
                    inner-toggle-div shape as SpellCard/MonsterCard (the header
                    also hosts the bookmark checkbox). */}
                <div {...cardToggleProps(isExpanded, toggleDetails)}>
                    <div className="card-title">{equipmentItem.name}</div>
                    <div>
                        <i>
                            {equipmentItem.equipment_category}
                            {equipmentItem.cost && (
                                <>, cost {equipmentItem.cost.quantity} {equipmentItem.cost.unit}</>
                            )}
                        </i>
                        {equipmentItem.weight != null && equipmentItem.weight !== '' && Number(equipmentItem.weight) > 0 && (
                            <i>, weight {equipmentItem.weight} lb.</i>
                        )}
                    </div>
                </div>
                <div className="form-check">
                    <input
                        className="form-check-input"
                        type="checkbox"
                        id={`bookmarked-${equipmentItem.index}`}
                        checked={equipmentItem.bookmarked || false}
                        onChange={handleCheckboxChange}
                    />
                    <label
                        className="form-check-label"
                        htmlFor={`bookmarked-${equipmentItem.index}`}
                        onClick={handleLabelClick}
                    >
                        Bookmarked
                    </label>
                </div>
            </div>

            {isExpanded && (
                <div className="card-body">
                    <div className="card-text">
                        <CategoryDetails
                            equipmentItem={equipmentItem}
                            weaponRange={weaponRange}
                            ruleVersion={ruleVersion}
                        />
                        <ItemDescription equipmentItem={equipmentItem} />
                        <ItemSpecial equipmentItem={equipmentItem} />
                    </div>
                </div>
            )}
        </div>
    );
}
export default EquipmentItem;

