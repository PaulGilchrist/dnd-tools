// @maintained-by-ai 2026-12-12
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import EquipmentItem from './EquipmentItem';

// Plan 07 regression coverage. The hyphenated damage-threshold, mph miles-per-day,
// and object-shaped contents cases are covered in EquipmentItem.test.jsx; this
// file keeps only the plan-07 data-shape fixes unique to it (underscore key,
// zero threshold, string items/types, ft/round speed, dimensions, actions,
// ammunition quantity).

const NOOP = () => { };

const renderItem = (equipmentItem) => render(
    <EquipmentItem
        equipmentItem={{ index: 'x', name: 'X', cost: { quantity: 1, unit: 'gp' }, ...equipmentItem }}
        expand
        onExpand={NOOP}
        onBookmarkChange={NOOP}
        ruleVersion="5e"
    />
);

const bodyText = () => document.body.textContent;

describe('EquipmentItem — plan 07 fixes', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    describe('C1 — the two damage-threshold keys', () => {
        // Galley uses the underscore key; the old code read only the hyphenated one.
        // (Hyphenated-with-a-value is covered in EquipmentItem.test.jsx.)
        it('reads damage_threshold (underscore)', () => {
            renderItem({ equipment_category: 'Mounts and Vehicles', vehicle_category: 'Waterborne', damage_threshold: 20 });
            expect(bodyText()).toContain('Damage Threshold:');
            expect(bodyText()).toContain('20');
        });

        // Airship and Rowboat carry a literal 0, which `&&` used to hide.
        // Also exercises the hyphenated key resolution via `??`.
        it('renders a zero threshold rather than hiding it', () => {
            renderItem({ equipment_category: 'Mounts and Vehicles', vehicle_category: 'Airborne', 'damage-threshold': 0 });
            expect(bodyText()).toContain('Damage Threshold:');
            expect(bodyText()).toContain('0');
        });

        it('renders no threshold line when neither key is present', () => {
            renderItem({ equipment_category: 'Mounts and Vehicles', vehicle_category: 'Waterborne' });
            expect(bodyText()).not.toContain('Damage Threshold:');
        });
    });

    describe('speed miles-per-day', () => {
        // A Camel is 50 ft/round. Multiplying by 24 printed "1200 miles per day".
        // (The mph case is covered in EquipmentItem.test.jsx.)
        it('omits the miles figure for a ft/round speed', () => {
            renderItem({
                equipment_category: 'Mounts and Vehicles',
                vehicle_category: 'Mounts and Other Animals',
                speed: { quantity: 50, unit: 'ft/round' },
            });
            expect(bodyText()).toContain('50 ft/round');
            expect(bodyText()).not.toContain('miles per day');
        });
    });

    describe('C3 — pack contents', () => {
        // contents[].item is a string on all 7 packs; reading .item.name printed "1 undefined".
        // (Object-shaped items are covered in EquipmentItem.test.jsx.)
        it('renders a string item name', () => {
            renderItem({
                equipment_category: 'Adventuring Gear',
                gear_category: 'Equipment Packs',
                contents: [{ item: 'Backpack', quantity: 1 }, { item: 'Torch', quantity: 10 }],
            });
            expect(bodyText()).toContain('1 Backpack');
            expect(bodyText()).toContain('10 Torch');
            expect(bodyText()).not.toContain('undefined');
        });
    });

    describe('weapon damage type', () => {
        // damage_type is a string on all 36 weapons; reading .name dropped it.
        it('renders string damage types for normal and two-handed damage', () => {
            renderItem({
                equipment_category: 'Weapon',
                weapon_category: 'Martial',
                weapon_range: 'Melee',
                damage: { damage_dice: '1d8', damage_type: 'Slashing' },
                two_handed_damage: { damage_dice: '1d10', damage_type: 'Slashing' },
            });
            expect(bodyText()).toContain('Damage:');
            expect(bodyText()).toContain('1d8 Slashing');
            expect(bodyText()).toContain('1d10 Slashing');
        });
    });

    describe('new fields', () => {
        it('renders vehicle dimensions', () => {
            renderItem({
                equipment_category: 'Mounts and Vehicles',
                vehicle_category: 'Waterborne Vehicles',
                dimensions: {
                    category: 'Gargantuan',
                    length: { quantity: 130, unit: 'ft.' },
                    width: { quantity: 20, unit: 'ft.' },
                },
            });
            expect(bodyText()).toContain('Dimensions:');
            expect(bodyText()).toContain('Gargantuan');
            expect(bodyText()).toContain('130 ft.');
            expect(bodyText()).toContain('20 ft.');
        });

        it('renders vehicle actions', () => {
            renderItem({
                equipment_category: 'Mounts and Vehicles',
                vehicle_category: 'Waterborne Vehicles',
                actions: [{ name: 'Fire Ballistas', description: 'Ranged Weapon Attack: +6 to hit.' }],
            });
            expect(bodyText()).toContain('Fire Ballistas:');
            expect(bodyText()).toContain('+6 to hit');
        });

        it('renders an ammunition quantity', () => {
            renderItem({
                equipment_category: 'Adventuring Gear',
                gear_category: 'Ammunition',
                quantity: 20,
            });
            expect(screen.getByText('Quantity:')).toBeInTheDocument();
            expect(bodyText()).toContain('20');
        });

        it('renders no quantity line when absent', () => {
            renderItem({ equipment_category: 'Adventuring Gear', gear_category: 'Standard Gear' });
            expect(bodyText()).not.toContain('Quantity:');
        });
    });
});