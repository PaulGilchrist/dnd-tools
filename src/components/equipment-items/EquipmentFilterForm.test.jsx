// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import EquipmentFilterForm from './EquipmentFilterForm';

// Same data-read pattern as MagicItemCard.smoke.test.jsx: the Category,
// Range, and Property dropdowns' vocabularies must track the real data file,
// not hand-maintained lists. Depth is 3×`..` from src/components/
// equipment-items/ (same as the smoke test's src/components/common/); the
// non-empty assertion below makes a wrong depth fail loudly instead of as
// "0 unique values".
const DATA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'public', 'data');
const readEquipment = () => {
    const items = JSON.parse(readFileSync(resolve(DATA_ROOT, 'equipment.json'), 'utf8'));
    expect(items.length).toBeGreaterThan(200);
    return items;
};

const defaultFilter = {
    category: 'All',
    bookmarked: 'All',
    name: '',
    property: 'All',
    range: 'All',
};

const createProps = (filterOverrides = {}) => ({
    filter: { ...defaultFilter, ...filterOverrides },
    setFilter: vi.fn(),
    onFilterChange: vi.fn(),
});

const selectByName = (container, name) => container.querySelector(`select[name="${name}"]`);

describe('EquipmentFilterForm', () => {
    describe('name filter', () => {
        it('shows the current name and propagates edits to both callbacks', () => {
            const props = createProps({ name: 'sword' });
            render(<EquipmentFilterForm {...props} />);
            expect(screen.getByLabelText('Name')).toHaveValue('sword');
            fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'spear' } });
            const expectedFilter = { ...defaultFilter, name: 'spear' };
            expect(props.setFilter).toHaveBeenCalledWith(expectedFilter);
            expect(props.onFilterChange).toHaveBeenCalledWith(expectedFilter);
        });

        it('shows the validation error and invalid class at 50+ characters', () => {
            render(<EquipmentFilterForm {...createProps({ name: 'a'.repeat(50) })} />);
            expect(screen.getByText(/Name should be less than 50 characters/)).toBeInTheDocument();
            expect(document.querySelector('.has-error.invalid')).toBeInTheDocument();
        });

        // Boundary alignment (2026-12-10 QA): the alert fires at length >= 50,
        // so the input's maxLength is MAX_NAME_LENGTH (49) — typing can never
        // produce the alert state.
        it('accepts the longest typeable name (49 chars) with maxLength aligned to the validation bound', () => {
            render(<EquipmentFilterForm {...createProps({ name: 'a'.repeat(49) })} />);
            const input = screen.getByLabelText('Name');
            expect(input).toHaveAttribute('maxlength', '49');
            expect(input).toHaveValue('a'.repeat(49));
            expect(screen.queryByText(/Name should be less than 50 characters/)).not.toBeInTheDocument();
            expect(document.querySelector('.has-error.invalid')).not.toBeInTheDocument();
        });

        // The pattern must accept the characters equipment names actually use
        // (apostrophes, parentheses, ...) and reject everything else — checked
        // against the data rather than a hardcoded regex, so the pattern and
        // the data cannot drift silently.
        it('accepts real equipment names and rejects characters outside them', () => {
            const tricky = readEquipment().find((item) => /['()]/.test(item.name));
            expect(tricky).toBeDefined();
            const { rerender } = render(<EquipmentFilterForm {...createProps({ name: tricky.name })} />);
            expect(screen.getByLabelText('Name').validity.valid).toBe(true);
            rerender(<EquipmentFilterForm {...createProps({ name: '!!!' })} />);
            expect(screen.getByLabelText('Name').validity.valid).toBe(false);
        });

        it('prevents implicit form submission so Enter never reloads the SPA', () => {
            render(<EquipmentFilterForm {...createProps()} />);
            const form = document.querySelector('form');
            const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
            form.dispatchEvent(submitEvent);
            expect(submitEvent.defaultPrevented).toBe(true);
        });
    });

    describe('category filter', () => {
        it('propagates category changes to both callbacks', () => {
            const props = createProps();
            const { container } = render(<EquipmentFilterForm {...props} />);
            fireEvent.change(selectByName(container, 'category'), { target: { value: 'Weapon' } });
            expect(props.setFilter).toHaveBeenCalledWith(expect.objectContaining({ category: 'Weapon' }));
            expect(props.onFilterChange).toHaveBeenCalledWith(expect.objectContaining({ category: 'Weapon' }));
        });

        // Data-lock (mirrors the magic-items Type-vocabulary fix 87ff04a):
        // every equipment_category in the data must be reachable through the
        // dropdown, and no phantom category may appear.
        it('category options match the equipment data plus the All sentinel', () => {
            const { container } = render(<EquipmentFilterForm {...createProps()} />);
            const optionValues = Array.from(selectByName(container, 'category').options).map((o) => o.value);
            expect(optionValues[0]).toBe('All');
            const dataCategories = [...new Set(readEquipment().map((item) => item.equipment_category))];
            expect(optionValues.slice(1).sort()).toEqual([...dataCategories].sort());
        });

        it('reflects a non-default category in the select', () => {
            const { container } = render(<EquipmentFilterForm {...createProps({ category: 'Armor' })} />);
            expect(selectByName(container, 'category')).toHaveValue('Armor');
        });
    });

    describe('weapon-only fields (Range and Property)', () => {
        it('shows Range and Property (defaulted to All) only for the Weapon category', () => {
            const weapon = render(<EquipmentFilterForm {...createProps({ category: 'Weapon' })} />);
            expect(selectByName(weapon.container, 'range')).toHaveValue('All');
            expect(selectByName(weapon.container, 'property')).toHaveValue('All');

            const armor = render(<EquipmentFilterForm {...createProps({ category: 'Armor' })} />);
            expect(selectByName(armor.container, 'range')).not.toBeInTheDocument();
            expect(selectByName(armor.container, 'property')).not.toBeInTheDocument();
        });

        it('propagates range and property changes to both callbacks', () => {
            const props = createProps({ category: 'Weapon' });
            const { container } = render(<EquipmentFilterForm {...props} />);
            fireEvent.change(selectByName(container, 'range'), { target: { value: 'Melee' } });
            fireEvent.change(selectByName(container, 'property'), { target: { value: 'Finesse' } });
            expect(props.setFilter).toHaveBeenCalledWith(expect.objectContaining({ range: 'Melee' }));
            expect(props.setFilter).toHaveBeenCalledWith(expect.objectContaining({ property: 'Finesse' }));
            expect(props.onFilterChange).toHaveBeenCalledWith(expect.objectContaining({ range: 'Melee' }));
            expect(props.onFilterChange).toHaveBeenCalledWith(expect.objectContaining({ property: 'Finesse' }));
        });

        // Data-locks for Range and Property (mirrors the magic-items
        // Type-vocabulary fix 87ff04a): the hardcoded option lists had drifted
        // from equipment.json — the data's "Special" property (carried by
        // lance and net) had no option, leaving those items unreachable
        // through the Property axis. Each dropdown's values (after the "All"
        // sentinel) must equal the unique values in the data file.
        it('range options match the weapon_range values in equipment.json', () => {
            const { container } = render(<EquipmentFilterForm {...createProps({ category: 'Weapon' })} />);
            const optionValues = Array.from(selectByName(container, 'range').options).map((o) => o.value);
            const dataRanges = [...new Set(readEquipment().filter((item) => item.weapon_range).map((item) => item.weapon_range))];
            expect(optionValues[0]).toBe('All');
            expect(optionValues.slice(1).sort()).toEqual([...dataRanges].sort());
        });

        it('property options match the unique property values in equipment.json', () => {
            const { container } = render(<EquipmentFilterForm {...createProps({ category: 'Weapon' })} />);
            const optionValues = Array.from(selectByName(container, 'property').options).map((o) => o.value);
            const dataProperties = [...new Set(readEquipment().flatMap((item) => item.properties || []))];
            expect(optionValues[0]).toBe('All');
            expect(optionValues.slice(1).sort()).toEqual([...dataProperties].sort());
            // The documented drift, locked explicitly: Special is reachable
            expect(optionValues).toContain('Special');
        });

        // The description panel is owned by WeaponPropertyDescription
        // (.equipmentItems-weapon-property-description, rendered below the form
        // in EquipmentItems). The form must NOT render its own header-only
        // .weapon-property-description block — a refactor 65e878a leftover.
        it('renders no weapon-property description content even with a property selected', () => {
            render(<EquipmentFilterForm {...createProps({ category: 'Weapon', property: 'Finesse' })} />);
            expect(document.querySelector('.weapon-property-description')).not.toBeInTheDocument();
            expect(screen.queryByText(/Weapon Property/)).not.toBeInTheDocument();
        });
    });

    describe('bookmarked filter', () => {
        it('propagates bookmarked changes to both callbacks', () => {
            const props = createProps();
            const { container } = render(<EquipmentFilterForm {...props} />);
            fireEvent.change(selectByName(container, 'bookmarked'), { target: { value: 'false' } });
            expect(props.setFilter).toHaveBeenCalledWith(expect.objectContaining({ bookmarked: 'false' }));
            expect(props.onFilterChange).toHaveBeenCalledWith(expect.objectContaining({ bookmarked: 'false' }));
        });

        it("offers the monster lane's three options", () => {
            const { container } = render(<EquipmentFilterForm {...createProps()} />);
            const select = selectByName(container, 'bookmarked');
            expect(Array.from(select.options).map((o) => o.value)).toEqual(['All', 'true', 'false']);
            expect(Array.from(select.options).map((o) => o.textContent)).toEqual(['All', 'Bookmarked Only', 'Not Bookmarked']);
        });

        it("reflects the value and normalizes the legacy 'Bookmarked' literal to 'true'", () => {
            // The pre-parity UI persisted the literal 'Bookmarked'. Lanes
            // normalize it to 'true' on load, and the form's display-level
            // normalize is defense-in-depth, so the select reads back 'true'
            // (Bookmarked Only displayed) instead of falling back to index 0
            // ("All") and contradicting the list.
            const trueRender = render(<EquipmentFilterForm {...createProps({ bookmarked: 'true' })} />);
            expect(selectByName(trueRender.container, 'bookmarked')).toHaveValue('true');

            const { container } = render(<EquipmentFilterForm {...createProps({ bookmarked: 'Bookmarked' })} />);
            const select = selectByName(container, 'bookmarked');
            expect(Array.from(select.options).map((o) => o.value)).not.toContain('Bookmarked');
            expect(select).toHaveValue('true');
            expect(select.options[select.selectedIndex].textContent).toBe('Bookmarked Only');
        });
    });

    describe('combined filters', () => {
        it('preserves existing filter values when one field changes', () => {
            const props = createProps({ name: 'bow', category: 'Weapon', bookmarked: 'Bookmarked' });
            const { container } = render(<EquipmentFilterForm {...props} />);
            fireEvent.change(selectByName(container, 'range'), { target: { value: 'Ranged' } });
            expect(props.setFilter).toHaveBeenCalledWith({
                name: 'bow',
                category: 'Weapon',
                bookmarked: 'Bookmarked',
                property: 'All',
                range: 'Ranged',
            });
        });
    });

    describe('robustness', () => {
        it('renders with an empty name and All selects when filter values are undefined', () => {
            const props = createProps();
            props.filter = { category: undefined, bookmarked: undefined, name: undefined, property: undefined, range: undefined };
            expect(() => render(<EquipmentFilterForm {...props} />)).not.toThrow();
            expect(screen.getByLabelText('Name')).toHaveValue('');
            expect(document.querySelector('select[name="category"]')).toHaveValue('All');
            expect(document.querySelector('select[name="bookmarked"]')).toHaveValue('All');
        });
    });
});