// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import EquipmentItemList from './EquipmentItemList';

// The real card is covered by EquipmentItem.test.jsx. Here it is replaced by a
// stand-in that mirrors the card contract (the card element carries
// id={equipmentItem.index}) and exposes the callback props as buttons so the
// list wrapper's prop wiring can be observed through clicks.
vi.mock('./EquipmentItem', () => ({
    default: vi.fn(({ equipmentItem, expand, onExpand, onBookmarkChange }) => (
        <div id={equipmentItem?.index} data-testid={`equipment-item-${equipmentItem?.index}`}>
            {equipmentItem?.name}
            {expand ? <span data-testid="expanded">expanded</span> : null}
            <button data-testid={`expand-btn-${equipmentItem?.index}`} onClick={() => onExpand(true)}>expand</button>
            <button data-testid={`collapse-btn-${equipmentItem?.index}`} onClick={() => onExpand(false)}>collapse</button>
            <button data-testid={`bookmark-btn-${equipmentItem?.index}`} onClick={() => onBookmarkChange(equipmentItem?.index, true)}>bookmark</button>
        </div>
    )),
}));

const EquipmentItem = vi.mocked(await import('./EquipmentItem')).default;

describe('EquipmentItemList', () => {
    const mockItems = [
        { index: 'backpack', name: 'Backpack', equipment_category: 'Adventuring Gear' },
        { index: 'longsword', name: 'Longsword', equipment_category: 'Weapon' },
        { index: 'chain-mail', name: 'Chain Mail', equipment_category: 'Armor' },
    ];

    const showAll = () => true;
    const showOnly = (idx) => (item) => item.index === idx;

    const renderList = (overrides = {}) =>
        render(
            <EquipmentItemList
                filteredItems={mockItems}
                showEquipmentItem={showAll}
                shownCard=""
                expandCard={vi.fn()}
                handleBookmarkChange={vi.fn()}
                ruleVersion="5e"
                {...overrides}
            />,
        );

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders a list container with an item for each entry when the filter passes', () => {
        renderList();
        expect(document.querySelector('.list')).toBeInTheDocument();
        expect(screen.getByTestId('equipment-item-backpack')).toBeInTheDocument();
        expect(screen.getByTestId('equipment-item-longsword')).toBeInTheDocument();
        expect(screen.getByTestId('equipment-item-chain-mail')).toBeInTheDocument();
    });

    it('renders each item index exactly once as a DOM id (card carries it; wrapper must not duplicate)', () => {
        renderList();
        // Regression lock: the wrapper and the inner card used to share
        // id=<index> (duplicate nested DOM ids — invalid HTML). Only the
        // card carries the id now, so each index must appear exactly once.
        expect(document.querySelectorAll('#backpack')).toHaveLength(1);
        expect(document.querySelectorAll('#longsword')).toHaveLength(1);
        expect(document.querySelectorAll('#chain-mail')).toHaveLength(1);
    });

    it('does not render items that fail the showEquipmentItem filter', () => {
        renderList({ showEquipmentItem: showOnly('longsword') });
        expect(screen.getByTestId('equipment-item-longsword')).toBeInTheDocument();
        expect(screen.queryByTestId('equipment-item-backpack')).not.toBeInTheDocument();
        expect(screen.queryByTestId('equipment-item-chain-mail')).not.toBeInTheDocument();
    });

    it('expands only the shownCard item', () => {
        renderList({ shownCard: 'longsword' });
        const expanded = screen.getAllByTestId('expanded');
        expect(expanded).toHaveLength(1);
        expect(expanded[0].closest('#longsword')).toBeInTheDocument();
    });

    it('expands nothing when shownCard points to a non-existent item', () => {
        renderList({ shownCard: 'non-existent' });
        expect(screen.queryByTestId('expanded')).not.toBeInTheDocument();
    });

    it('calls expandCard with the item index for both expand and collapse', () => {
        const expandCard = vi.fn();
        renderList({ filteredItems: [mockItems[0]], expandCard });
        fireEvent.click(screen.getByTestId('expand-btn-backpack'));
        expect(expandCard).toHaveBeenCalledWith('backpack', true);
        fireEvent.click(screen.getByTestId('collapse-btn-backpack'));
        expect(expandCard).toHaveBeenCalledWith('backpack', false);
    });

    it('passes handleBookmarkChange through to EquipmentItem', () => {
        const bookmarkChange = vi.fn();
        renderList({ filteredItems: [mockItems[0]], handleBookmarkChange: bookmarkChange });
        fireEvent.click(screen.getByTestId('bookmark-btn-backpack'));
        expect(bookmarkChange).toHaveBeenCalledWith('backpack', true);
    });

    it('passes ruleVersion and each item through to every EquipmentItem', () => {
        renderList({ ruleVersion: '2024' });
        expect(EquipmentItem).toHaveBeenCalledTimes(mockItems.length);
        EquipmentItem.mock.calls.forEach(([props], i) => {
            expect(props).toMatchObject({ equipmentItem: mockItems[i], ruleVersion: '2024' });
        });
    });

    it('renders an empty list without crashing for an empty filteredItems array', () => {
        renderList({ filteredItems: [] });
        expect(document.querySelector('.list')).toBeEmptyDOMElement();
    });

    it.each([
        ['undefined', undefined],
        ['null', null],
    ])('throws when filteredItems is %s (the component contract requires an array)', (_label, value) => {
        // The parent (EquipmentItems) always derives filteredItems via
        // .filter(), so a non-array is a contract violation, not a runtime
        // state to tolerate. This pins the actual behavior honestly.
        expect(() => renderList({ filteredItems: value })).toThrow(TypeError);
    });
});