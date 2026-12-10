import EquipmentItem from './EquipmentItem';

function EquipmentItemList({ filteredItems, showEquipmentItem, shownCard, expandCard, handleBookmarkChange, ruleVersion }) {
    return (
        <div className="list">
            {filteredItems.map((equipmentItem) => (
                /* No id here: the inner EquipmentItem card carries id={equipmentItem.index};
                   duplicating it on the wrapper is invalid HTML. */
                <div key={equipmentItem.index}>
                    {showEquipmentItem(equipmentItem) && (
                        <EquipmentItem 
                            equipmentItem={equipmentItem}
                            expand={shownCard === equipmentItem.index}
                            onExpand={(expanded) => expandCard(equipmentItem.index, expanded)}
                            onBookmarkChange={handleBookmarkChange}
                            ruleVersion={ruleVersion}
                        />
                    )}
                </div>
            ))}
        </div>
    );
}

export default EquipmentItemList;
