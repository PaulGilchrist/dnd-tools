import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import EquipmentItem from './EquipmentItem';

vi.mock('../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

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
        it('reads damage_threshold (underscore)', () => {
            renderItem({ equipment_category: 'Mounts and Vehicles', vehicle_category: 'Waterborne', damage_threshold: 20 });
            expect(bodyText()).toContain('Damage Threshold:');
            expect(bodyText()).toContain('20');
        });

        it('still reads damage-threshold (hyphen)', () => {
            renderItem({ equipment_category: 'Mounts and Vehicles', vehicle_category: 'Airborne', 'damage-threshold': 15 });
            expect(bodyText()).toContain('15');
        });

        // Airship and Rowboat carry a literal 0, which `&&` used to hide.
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
        it('omits the miles figure for a ft/round speed', () => {
            renderItem({
                equipment_category: 'Mounts and Vehicles',
                vehicle_category: 'Mounts and Other Animals',
                speed: { quantity: 50, unit: 'ft/round' },
            });
            expect(bodyText()).toContain('50 ft/round');
            expect(bodyText()).not.toContain('miles per day');
        });

        it('keeps the miles figure for an mph speed', () => {
            renderItem({
                equipment_category: 'Mounts and Vehicles',
                vehicle_category: 'Waterborne Vehicles',
                speed: { quantity: 4, unit: 'mph' },
            });
            expect(bodyText()).toContain('4 mph (96 miles per day)');
        });
    });

    describe('C3 — pack contents', () => {
        // contents[].item is a string on all 7 packs; reading .item.name printed "1 undefined".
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

        it('still supports an object-shaped item', () => {
            renderItem({
                equipment_category: 'Adventuring Gear',
                contents: [{ item: { name: 'Rope' }, quantity: 2 }],
            });
            expect(bodyText()).toContain('2 Rope');
        });
    });

    describe('weapon damage type', () => {
        // damage_type is a string on all 36 weapons; reading .name dropped it.
        it('renders a string damage type', () => {
            renderItem({
                equipment_category: 'Weapon',
                weapon_category: 'Martial',
                weapon_range: 'Melee',
                damage: { damage_dice: '1d8', damage_type: 'Slashing' },
            });
            expect(bodyText()).toContain('Damage:');
            expect(bodyText()).toContain('1d8 Slashing');
        });

        it('renders a string two-handed damage type', () => {
            renderItem({
                equipment_category: 'Weapon',
                weapon_category: 'Martial',
                weapon_range: 'Melee',
                damage: { damage_dice: '1d8', damage_type: 'Slashing' },
                two_handed_damage: { damage_dice: '1d10', damage_type: 'Slashing' },
            });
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