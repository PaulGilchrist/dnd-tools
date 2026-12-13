// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import EquipmentItem from './EquipmentItem';

// Coverage map:
// - Data-shape fixes (underscore damage_threshold, ft/round speed, string contents/items,
//   string damage types, dimensions, actions, ammunition quantity) live in
//   EquipmentItem.plan07.test.jsx. This file keeps the cases that file delegates here:
//   the hyphenated 'damage-threshold' key, the mph miles-per-day conversion, and
//   object-shaped contents[].item.
// - The detail blocks are rendered by EquipmentCategoryDetails.jsx, which has no test
//   file of its own — these tests are its only coverage.

const createEquipmentItem = (overrides = {}) => ({
    index: 'longsword',
    name: 'Longsword',
    equipment_category: 'Weapon',
    weapon_category: 'Martial',
    weapon_range: 'Melee',
    cost: { quantity: 15, unit: 'gp' },
    weight: 3,
    damage: { damage_dice: '1d8', damage_type: { name: 'slashing' } },
    properties: ['Versatile'],
    description: ['A long blade with a sharp edge.'],
    bookmarked: false,
    ...overrides,
});

describe('EquipmentItem', () => {
    const onExpand = vi.fn();
    const onBookmarkChange = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    const renderItem = (overrides = {}, extraProps = {}) => {
        render(
            <EquipmentItem
                equipmentItem={createEquipmentItem(overrides)}
                onExpand={onExpand}
                onBookmarkChange={onBookmarkChange}
                {...extraProps}
            />,
        );
    };

    const bodyText = () => document.body.textContent;

    describe('edge cases', () => {
        it.each([
            ['undefined', undefined],
            ['null', null],
        ])('renders no card when equipmentItem is %s', (_label, value) => {
            const { container } = render(
                <EquipmentItem equipmentItem={value} onExpand={onExpand} onBookmarkChange={onBookmarkChange} />,
            );
            expect(container.querySelector('.card')).not.toBeInTheDocument();
        });
    });

    describe('default rendering', () => {
        it('renders name, category, and cost in the card header', () => {
            renderItem();
            expect(screen.getByText('Longsword', { selector: '.card-title' })).toBeInTheDocument();
            expect(bodyText()).toContain('Weapon, cost 15 gp');
        });

        it('renders without throwing when cost is missing', () => {
            renderItem({ cost: undefined });
            const text = bodyText();
            // The rest of the header still shows (name/category/weight)…
            expect(screen.getByText('Longsword', { selector: '.card-title' })).toBeInTheDocument();
            expect(text).toContain('Weapon');
            expect(text).toContain('weight 3 lb.');
            // …and no orphan "cost" label is left behind — the whole ", cost …"
            // fragment is guarded (parent-existence guard, same pattern as the
            // PropertyDetails rows). The app has a single route-level
            // ErrorBoundary, so an unguarded read here would take down the
            // whole lane page for one bad item.
            expect(text).not.toContain('cost');
        });

        it('renders weight when positive', () => {
            renderItem();
            expect(bodyText()).toContain('weight 3 lb.');
        });

        it.each([undefined, 0, ''])('omits weight when weight is %#', (weight) => {
            renderItem({ weight });
            expect(bodyText()).not.toContain('lb.');
        });

        it('checkbox is checked when bookmarked', () => {
            renderItem({ bookmarked: true });
            expect(screen.getByRole('checkbox')).toBeChecked();
        });

        it('checkbox is unchecked when not bookmarked', () => {
            renderItem({ bookmarked: false });
            expect(screen.getByRole('checkbox')).not.toBeChecked();
        });

        it('sets the card id from the item index', () => {
            renderItem();
            expect(document.getElementById('longsword')).toBeInTheDocument();
        });
    });

    describe('expand/collapse', () => {
        it('renders the detail body and active class when expanded', () => {
            renderItem({}, { expand: true });
            expect(document.querySelector('.card-body')).toBeInTheDocument();
            expect(document.querySelector('.card')).toHaveClass('active');
        });

        it('renders no detail body when collapsed', () => {
            renderItem();
            expect(document.querySelector('.card-body')).not.toBeInTheDocument();
        });

        it('calls onExpand(true) when the collapsed header is clicked', () => {
            renderItem();
            fireEvent.click(screen.getByRole('button'));
            expect(onExpand).toHaveBeenCalledWith(true);
        });

        it('calls onExpand(false) when the expanded header is clicked', () => {
            renderItem({}, { expand: true });
            fireEvent.click(screen.getByRole('button'));
            expect(onExpand).toHaveBeenCalledWith(false);
        });

        // Regression (F8 class, 2026-12-13 wave 2): onExpand is optional — the parent
        // notification must never throw when the prop is omitted. EquipmentItem is fully
        // controlled (isExpanded = expand prop), so with the prop omitted both header
        // toggle paths (mouse click and the shared cardToggleProps keyboard contract on
        // the inner toggle div) are silent no-ops: the card stays collapsed and expansion
        // remains parent-driven. Pre-fix this threw TypeError: onExpand is not a function.
        it('does not throw on click or keyboard with no onExpand prop; card stays collapsed (controlled)', () => {
            render(
                <EquipmentItem
                    equipmentItem={createEquipmentItem()}
                    expand={false}
                    onBookmarkChange={onBookmarkChange}
                />,
            );
            const toggle = screen.getByRole('button');

            expect(() => fireEvent.click(toggle)).not.toThrow();
            expect(document.querySelector('.card-body')).not.toBeInTheDocument();
            expect(toggle).toHaveAttribute('aria-expanded', 'false');

            expect(() => fireEvent.keyDown(toggle, { key: 'Enter' })).not.toThrow();
            expect(document.querySelector('.card-body')).not.toBeInTheDocument();
            expect(toggle).toHaveAttribute('aria-expanded', 'false');
        });
    });

    describe('bookmark', () => {
        it.each([
            { bookmarked: false, expected: true },
            { bookmarked: true, expected: false },
        ])('toggles the bookmark from $bookmarked to $expected', ({ bookmarked, expected }) => {
            renderItem({ bookmarked });
            fireEvent.click(screen.getByRole('checkbox'));
            expect(onBookmarkChange).toHaveBeenCalledWith('longsword', expected);
        });

        it('clicking the checkbox does not toggle the card', () => {
            renderItem();
            fireEvent.click(screen.getByRole('checkbox'));
            expect(onBookmarkChange).toHaveBeenCalled();
            expect(onExpand).not.toHaveBeenCalled();
        });

        it('clicking the bookmark label does not toggle the card', () => {
            renderItem();
            fireEvent.click(screen.getByText('Bookmarked'));
            expect(onExpand).not.toHaveBeenCalled();
        });
    });

    describe('weapon details when expanded', () => {
        it('shows weapon category and melee range', () => {
            renderItem({}, { expand: true });
            expect(bodyText()).toContain('Martial');
            expect(bodyText()).toContain('Range:');
            expect(bodyText()).toContain('Melee');
        });

        it('shows normal and long range for a ranged weapon', () => {
            renderItem({ weapon_range: 'Ranged', range: { normal: 80, long: 320 } }, { expand: true });
            expect(bodyText()).toContain('80 feet');
            expect(bodyText()).toContain('320 feet');
        });

        it('shows damage dice and type (object-shaped damage_type)', () => {
            renderItem({}, { expand: true });
            expect(bodyText()).toContain('Damage:');
            expect(bodyText()).toContain('1d8');
            expect(bodyText()).toContain('slashing');
        });

        it('shows two-handed damage when present', () => {
            renderItem(
                { two_handed_damage: { damage_dice: '1d10', damage_type: { name: 'slashing' } } },
                { expand: true },
            );
            expect(bodyText()).toContain('Two Handed Damage');
            expect(bodyText()).toContain('1d10');
        });

        it('shows throw range when present', () => {
            renderItem({ throw_range: { normal: 20, long: 60 } }, { expand: true });
            expect(bodyText()).toContain('Throw Range');
            expect(bodyText()).toContain('20 feet');
            expect(bodyText()).toContain('60 feet');
        });

        it('omits two-handed damage, throw range, and properties when absent', () => {
            renderItem({ two_handed_damage: undefined, throw_range: undefined, properties: [] }, { expand: true });
            expect(bodyText()).not.toContain('Two Handed Damage');
            expect(bodyText()).not.toContain('Throw Range');
            expect(bodyText()).not.toContain('Properties:');
        });

        it('shows weapon properties', () => {
            renderItem({ properties: ['Versatile', 'Heavy'] }, { expand: true });
            expect(bodyText()).toContain('Properties:');
            expect(bodyText()).toContain('Versatile');
            expect(bodyText()).toContain('Heavy');
        });

        it('shows weapon mastery for the 2024 rule version', () => {
            renderItem({ mastery: 'Pommel' }, { expand: true, ruleVersion: '2024' });
            expect(bodyText()).toContain('Weapon Mastery');
            expect(bodyText()).toContain('Pommel');
        });

        it('hides weapon mastery for the 5e rule version', () => {
            renderItem({ mastery: 'Pommel' }, { expand: true, ruleVersion: '5e' });
            expect(bodyText()).not.toContain('Weapon Mastery');
        });

        it('normalizes the "Meele" weapon_range typo to Melee', () => {
            renderItem({ weapon_range: 'Meele' }, { expand: true });
            expect(bodyText()).toContain('Range:');
            expect(bodyText()).toContain('Melee');
        });
    });

    describe('adventuring gear details', () => {
        it('shows gear category and pack contents (object-shaped items)', () => {
            renderItem(
                {
                    equipment_category: 'Adventuring Gear',
                    gear_category: 'Containers',
                    contents: [
                        { quantity: 2, item: { name: 'Bottle' } },
                        { quantity: 1, item: { name: 'Bag' } },
                    ],
                },
                { expand: true },
            );
            expect(bodyText()).toContain('Containers');
            expect(bodyText()).toContain('2 Bottle');
            expect(bodyText()).toContain('1 Bag');
        });

        it('omits the Contents line when contents is undefined', () => {
            renderItem(
                { equipment_category: 'Adventuring Gear', gear_category: 'Containers', contents: undefined },
                { expand: true },
            );
            expect(bodyText()).not.toContain('Contents');
        });

        it('omits the Contents line when contents is an empty array', () => {
            renderItem(
                { equipment_category: 'Adventuring Gear', gear_category: 'Containers', contents: [] },
                { expand: true },
            );
            // An empty array is truthy, so a bare `&&` guard would render a "Contents:"
            // label with no entries — regression guard for that.
            expect(bodyText()).toContain('Containers');
            expect(bodyText()).not.toContain('Contents');
        });
    });

    describe('armor details', () => {
        it('shows armor category and base armor class', () => {
            renderItem(
                {
                    equipment_category: 'Armor',
                    armor_category: 'Medium',
                    armor_class: { base: 14, dex_bonus: false, max_bonus: null },
                },
                { expand: true },
            );
            expect(bodyText()).toContain('Medium');
            expect(bodyText()).toContain('Armor Class');
            expect(bodyText()).toContain('14');
        });

        it('shows the DEX bonus indicator and max bonus', () => {
            renderItem(
                { equipment_category: 'Armor', armor_class: { base: 14, dex_bonus: true, max_bonus: 2 } },
                { expand: true },
            );
            expect(bodyText()).toContain('DEX bonus');
            expect(bodyText()).toContain('max 2');
        });

        it.each([null, undefined])('omits max DEX bonus when max_bonus is %#', (maxBonus) => {
            renderItem(
                { equipment_category: 'Armor', armor_class: { base: 16, dex_bonus: false, max_bonus: maxBonus } },
                { expand: true },
            );
            expect(bodyText()).not.toContain('max');
        });

        it.each([
            [13, true],
            [0, false],
        ])('shows Strength Min only when str_minimum is positive (%s)', (strMinimum, shown) => {
            renderItem({ equipment_category: 'Armor', str_minimum: strMinimum }, { expand: true });
            if (shown) {
                expect(bodyText()).toContain('Strength Min');
            } else {
                expect(bodyText()).not.toContain('Strength Min');
            }
        });

        it.each([
            [true, true],
            [false, false],
        ])('shows stealth disadvantage only when stealth_disadvantage is %s', (flag, shown) => {
            renderItem({ equipment_category: 'Armor', stealth_disadvantage: flag }, { expand: true });
            if (shown) {
                expect(bodyText()).toContain('Disadvantages');
                expect(bodyText()).toContain('Stealth');
            } else {
                expect(bodyText()).not.toContain('Disadvantages');
            }
        });
    });

    describe('mounts and vehicles details', () => {
        it('converts an mph speed to miles per day', () => {
            renderItem(
                { equipment_category: 'Mounts and Vehicles', speed: { quantity: 4, unit: 'mph' } },
                { expand: true },
            );
            expect(bodyText()).toContain('4 mph');
            expect(bodyText()).toContain('96 miles per day');
        });

        it('shows capacity, armor class, hit points, damage threshold, crew, passengers, and cargo', () => {
            renderItem(
                {
                    equipment_category: 'Mounts and Vehicles',
                    capacity: '2 tons',
                    armor_class: 13,
                    hit_points: 15,
                    'damage-threshold': 10,
                    crew: '8 minimum',
                    passengers: '10',
                    cargo: { quantity: 5, unit: 'tons' },
                },
                { expand: true },
            );
            const text = bodyText();
            expect(text).toContain('Capacity');
            expect(text).toContain('2 tons');
            expect(text).toContain('Armor Class');
            expect(text).toContain('Hit Points');
            expect(text).toContain('15');
            expect(text).toContain('Damage Threshold');
            expect(text).toContain('Crew');
            expect(text).toContain('8 minimum');
            expect(text).toContain('Passengers');
            expect(text).toContain('Cargo');
            // quantity and unit are separated by &nbsp; (U+00A0) in the source
            expect(text).toContain('5\u00A0tons');
        });
    });

    describe('property details', () => {
        it('shows construction time, maintenance cost, and hirelings', () => {
            renderItem(
                {
                    equipment_category: 'Property',
                    construction_time: { quantity: 30, unit: 'days' },
                    maintenance_cost: { quantity: 100, unit: 'gp', interval: 'per week' },
                    skilled_hirelings: 5,
                    untrained_hirelings: 20,
                },
                { expand: true },
            );
            const text = bodyText();
            expect(text).toContain('Construction Time');
            expect(text).toContain('30 days');
            expect(text).toContain('Maintenance Cost');
            expect(text).toContain('100 gp');
            expect(text).toContain('Skilled Hirelings');
            expect(text).toContain('Unskilled Hirelings');
        });

        it('renders without throwing when maintenance_cost is missing', () => {
            renderItem(
                {
                    equipment_category: 'Property',
                    construction_time: { quantity: 30, unit: 'days' },
                    skilled_hirelings: 5,
                    untrained_hirelings: 20,
                },
                { expand: true },
            );
            const text = bodyText();
            expect(text).toContain('Construction Time');
            expect(text).toContain('30 days');
            expect(text).toContain('Skilled Hirelings');
            expect(text).not.toContain('Maintenance Cost');
        });

        it('renders without throwing when construction_time is missing', () => {
            renderItem(
                {
                    equipment_category: 'Property',
                    maintenance_cost: { quantity: 100, unit: 'gp', interval: 'per week' },
                    skilled_hirelings: 5,
                    untrained_hirelings: 20,
                },
                { expand: true },
            );
            const text = bodyText();
            expect(text).toContain('Maintenance Cost');
            expect(text).toContain('100 gp');
            expect(text).toContain('Skilled Hirelings');
            expect(text).toContain('Unskilled Hirelings');
            expect(text).not.toContain('Construction Time');
        });
    });

    describe('tools details', () => {
        it('shows tool ability, utilize, and craft for the 2024 rule version', () => {
            renderItem(
                {
                    equipment_category: 'Tools',
                    tool_category: 'Artisan Tools',
                    ability: 'Dexterity',
                    utilize: 12,
                    craft: 8,
                },
                { expand: true, ruleVersion: '2024' },
            );
            const text = bodyText();
            expect(text).toContain('Artisan Tools');
            expect(text).toContain('Ability');
            expect(text).toContain('Dexterity');
            expect(text).toContain('Utilize');
            expect(text).toContain('12');
            expect(text).toContain('Craft');
        });

        it('hides 2024 tool fields for the 5e rule version', () => {
            renderItem(
                {
                    equipment_category: 'Tools',
                    tool_category: 'Artisan Tools',
                    ability: 'Dexterity',
                    utilize: 12,
                    craft: 8,
                },
                { expand: true, ruleVersion: '5e' },
            );
            const text = bodyText();
            expect(text).toContain('Artisan Tools');
            expect(text).not.toContain('Ability');
            expect(text).not.toContain('Utilize');
            expect(text).not.toContain('Craft');
        });
    });

    describe('description and special', () => {
        it('shows Description and Special sections with their entries', () => {
            renderItem(
                { description: ['First paragraph.', 'Second paragraph.'], special: ['Special 1.', 'Special 2.'] },
                { expand: true },
            );
            expect(screen.getByText('Description')).toBeInTheDocument();
            expect(screen.getByText('First paragraph.')).toBeInTheDocument();
            expect(screen.getByText('Second paragraph.')).toBeInTheDocument();
            expect(screen.getByText('Special')).toBeInTheDocument();
            expect(screen.getByText('Special 1.')).toBeInTheDocument();
            expect(screen.getByText('Special 2.')).toBeInTheDocument();
        });

        it('omits Description and Special sections when absent', () => {
            renderItem({ description: undefined, special: undefined }, { expand: true });
            expect(screen.queryByText('Description')).not.toBeInTheDocument();
            expect(screen.queryByText('Special')).not.toBeInTheDocument();
        });

        it('omits Description and Special sections when they are empty arrays', () => {
            renderItem({ description: [], special: [] }, { expand: true });
            // An empty array is truthy, so a bare `!x` guard would render a bare "Description"
            // / "Special" heading over an empty map — regression guard for that.
            expect(screen.queryByText('Description')).not.toBeInTheDocument();
            expect(screen.queryByText('Special')).not.toBeInTheDocument();
            // Nothing else in the card render tree emits an <hr/> — both sections are gone.
            expect(document.querySelectorAll('hr')).toHaveLength(0);
        });
    });
});