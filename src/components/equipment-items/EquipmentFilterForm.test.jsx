import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import EquipmentFilterForm from './EquipmentFilterForm';

vi.mock('../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

// Same data-read pattern as MagicItemCard.smoke.test.jsx: the Property
// dropdown's vocabulary must track the real data file, not a hand-maintained
// list. Depth is 3×`..` from src/components/equipment-items/ (same as the
// smoke test's src/components/common/); the non-empty assertion below makes a
// wrong depth fail loudly instead of as "0 unique values".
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

describe('EquipmentFilterForm', () => {
    beforeEach(() => {
        vi.clearAllMocks();
      });

    describe('default rendering', () => {
        it('renders the filter form container', () => {
            render(<EquipmentFilterForm {...createProps()} />);
            expect(document.querySelector('.filter-form')).toBeInTheDocument();
         });

        it('renders name input field', () => {
            render(<EquipmentFilterForm {...createProps()} />);
            expect(screen.getByLabelText('Name')).toBeInTheDocument();
         });

        it('renders category select', () => {
            render(<EquipmentFilterForm {...createProps()} />);
            expect(document.querySelector('select[name="category"]')).toBeInTheDocument();
         });

        it('renders bookmarked select', () => {
            render(<EquipmentFilterForm {...createProps()} />);
            expect(document.querySelector('select[name="bookmarked"]')).toBeInTheDocument();
         });

        it('name input starts with filter.name value', () => {
            render(<EquipmentFilterForm {...createProps({ name: 'sword' })} />);
            expect(screen.getByLabelText('Name')).toHaveValue('sword');
         });

        it('category select defaults to All', () => {
            render(<EquipmentFilterForm {...createProps()} />);
            const categorySelect = document.querySelector('select[name="category"]');
            expect(categorySelect).toHaveValue('All');
         });

        it('bookmarked select defaults to All', () => {
            render(<EquipmentFilterForm {...createProps()} />);
            const bookmarkedSelect = document.querySelector('select[name="bookmarked"]');
            expect(bookmarkedSelect).toHaveValue('All');
         });

        it('property select defaults to All when category is Weapon', () => {
            render(<EquipmentFilterForm {...createProps({ category: 'Weapon' })} />);
            const propertySelect = document.querySelector('select[name="property"]');
            expect(propertySelect).toHaveValue('All');
         });

        it('range select defaults to All when category is Weapon', () => {
            render(<EquipmentFilterForm {...createProps({ category: 'Weapon' })} />);
            const rangeSelect = document.querySelector('select[name="range"]');
            expect(rangeSelect).toHaveValue('All');
         });
      });

    describe('name filter', () => {
        it('calls setFilter and onFilterChange when name changes', () => {
            const props = createProps();
            render(<EquipmentFilterForm {...props} />);
            fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'sword' } });
            expect(props.setFilter).toHaveBeenCalledWith(expect.objectContaining({ name: 'sword' }));
            expect(props.onFilterChange).toHaveBeenCalledWith(expect.objectContaining({ name: 'sword' }));
         });

        it('clears name filter when input is emptied', () => {
            const props = createProps({ name: 'sword' });
            render(<EquipmentFilterForm {...props} />);
            fireEvent.change(screen.getByLabelText('Name'), { target: { value: '' } });
            expect(props.setFilter).toHaveBeenCalledWith(expect.objectContaining({ name: '' }));
         });

        it('shows validation error when name is 50+ characters', () => {
            const longName = 'a'.repeat(50);
            render(<EquipmentFilterForm {...createProps({ name: longName })} />);
            expect(screen.getByText(/Name should be less than 50 characters/)).toBeInTheDocument();
         });

        // Boundary alignment (2026-12-10 QA): the alert fires at length >= 50,
        // so the input's maxLength is MAX_NAME_LENGTH (49) — typing can never
        // produce the alert state.
        it('renders the name input with maxLength aligned to the validation bound (49)', () => {
            render(<EquipmentFilterForm {...createProps()} />);
            expect(screen.getByLabelText('Name')).toHaveAttribute('maxlength', '49');
        });

        it('shows no validation error at the maximum typeable length (49 chars)', () => {
            render(<EquipmentFilterForm {...createProps({ name: 'a'.repeat(49) })} />);
            expect(screen.getByLabelText('Name')).toHaveValue('a'.repeat(49));
            expect(screen.queryByText(/Name should be less than 50 characters/)).not.toBeInTheDocument();
         });

        it('does not show validation error when name is under 50 characters', () => {
            render(<EquipmentFilterForm {...createProps({ name: 'short name' })} />);
            expect(screen.queryByText(/Name should be less than 50 characters/)).not.toBeInTheDocument();
         });

        it('adds invalid class to has-error div when name is 50+ characters', () => {
            const longName = 'a'.repeat(50);
            render(<EquipmentFilterForm {...createProps({ name: longName })} />);
            expect(document.querySelector('.has-error.invalid')).toBeInTheDocument();
         });

        it('does not add invalid class when name is under 50 characters', () => {
            render(<EquipmentFilterForm {...createProps({ name: 'short' })} />);
            expect(document.querySelector('.has-error.invalid')).not.toBeInTheDocument();
         });

        it('calls callbacks with the complete new filter object', () => {
            const props = createProps();
            render(<EquipmentFilterForm {...props} />);
            fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'bow' } });
            const expectedFilter = { ...defaultFilter, name: 'bow' };
            expect(props.setFilter).toHaveBeenCalledWith(expectedFilter);
            expect(props.onFilterChange).toHaveBeenCalledWith(expectedFilter);
         });

        it('keeps the name pattern in sync with characters that appear in equipment names', () => {
            render(<EquipmentFilterForm {...createProps({ name: "Alchemist's fire (flask)" })} />);
            const input = screen.getByLabelText('Name');
            expect(input).toHaveAttribute('pattern', String.raw`[A-Za-z0-9 \(\)',:'\-]+`);
            expect(input.validity.valid).toBe(true);
         });

        it('marks names with characters outside equipment-name data invalid', () => {
            render(<EquipmentFilterForm {...createProps({ name: '!!!' })} />);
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
        it('calls setFilter and onFilterChange when category changes', () => {
            const props = createProps();
            render(<EquipmentFilterForm {...props} />);
            const categorySelect = document.querySelector('select[name="category"]');
            fireEvent.change(categorySelect, { target: { value: 'Weapon' } });
            expect(props.setFilter).toHaveBeenCalledWith(expect.objectContaining({ category: 'Weapon' }));
            expect(props.onFilterChange).toHaveBeenCalledWith(expect.objectContaining({ category: 'Weapon' }));
         });

        it('contains all category options', () => {
            render(<EquipmentFilterForm {...createProps()} />);
            const select = document.querySelector('select[name="category"]');
            expect(select.options.length).toBe(8);
         });

        it('reflects selected category in the select element', () => {
            render(<EquipmentFilterForm {...createProps({ category: 'Armor' })} />);
            const select = document.querySelector('select[name="category"]');
            expect(select).toHaveValue('Armor');
         });

        it('changes to Mounts and Vehicles category', () => {
            const props = createProps();
            render(<EquipmentFilterForm {...props} />);
            const categorySelect = document.querySelector('select[name="category"]');
            fireEvent.change(categorySelect, { target: { value: 'Mounts and Vehicles' } });
            expect(props.setFilter).toHaveBeenCalledWith(expect.objectContaining({ category: 'Mounts and Vehicles' }));
         });
      });

    describe('weapon-only fields (Range and Property)', () => {
        it('shows range and property selects only when Weapon category is selected', () => {
            render(<EquipmentFilterForm {...createProps({ category: 'Weapon' })} />);
            expect(document.querySelector('select[name="range"]')).toBeInTheDocument();
            expect(document.querySelector('select[name="property"]')).toBeInTheDocument();
         });

        it('does not show range and property selects when category is not Weapon', () => {
            render(<EquipmentFilterForm {...createProps({ category: 'Armor' })} />);
            expect(document.querySelector('select[name="range"]')).not.toBeInTheDocument();
            expect(document.querySelector('select[name="property"]')).not.toBeInTheDocument();
         });

        it('does not show range and property selects when category is All', () => {
            render(<EquipmentFilterForm {...createProps({ category: 'All' })} />);
            expect(document.querySelector('select[name="range"]')).not.toBeInTheDocument();
            expect(document.querySelector('select[name="property"]')).not.toBeInTheDocument();
         });

        it('calls setFilter and onFilterChange when range changes', () => {
            const props = createProps({ category: 'Weapon' });
            render(<EquipmentFilterForm {...props} />);
            fireEvent.change(document.querySelector('select[name="range"]'), { target: { value: 'Melee' } });
            expect(props.setFilter).toHaveBeenCalledWith(expect.objectContaining({ range: 'Melee' }));
            expect(props.onFilterChange).toHaveBeenCalledWith(expect.objectContaining({ range: 'Melee' }));
         });

        it('calls setFilter and onFilterChange when property changes', () => {
            const props = createProps({ category: 'Weapon' });
            render(<EquipmentFilterForm {...props} />);
            fireEvent.change(document.querySelector('select[name="property"]'), { target: { value: 'Finesse' } });
            expect(props.setFilter).toHaveBeenCalledWith(expect.objectContaining({ property: 'Finesse' }));
            expect(props.onFilterChange).toHaveBeenCalledWith(expect.objectContaining({ property: 'Finesse' }));
         });

        it('range select contains All, Melee, and Ranged options', () => {
            render(<EquipmentFilterForm {...createProps({ category: 'Weapon' })} />);
            const select = document.querySelector('select[name="range"]');
            expect(select.options.length).toBe(3);
         });

        it('property select contains all weapon property options', () => {
            render(<EquipmentFilterForm {...createProps({ category: 'Weapon' })} />);
            const select = document.querySelector('select[name="property"]');
            const expectedProperties = [
                 'All', 'Ammunition', 'Finesse', 'Heavy', 'Light',
                 'Loading', 'Monk', 'Reach', 'Special', 'Thrown',
                 'Two-Handed', 'Versatile',
             ];
            expect(select.options.length).toBe(expectedProperties.length);
         });

        // Data-locking regression (mirrors the magic-items Type-vocabulary fix
        // 87ff04a): the hardcoded Property option list had drifted from
        // equipment.json — the data's "Special" property (carried by lance and
        // net) had no option, leaving those items unreachable through the
        // Property axis. The dropdown's option values (after the "All"
        // sentinel) must equal the unique `properties` values in the data
        // file, in both directions.
        it('property select options match the unique property values in equipment.json', () => {
            const { container } = render(<EquipmentFilterForm {...createProps({ category: 'Weapon' })} />);
            const select = container.querySelector('select[name="property"]');
            const dataProperties = [...new Set(readEquipment().flatMap((item) => item.properties || []))];
            const optionValues = Array.from(select.options).map((o) => o.value);
            // First option is the "All" sentinel; the rest are exactly the data properties
            expect(optionValues[0]).toBe('All');
            expect(optionValues.slice(1).sort()).toEqual([...dataProperties].sort());
            // The documented drift, locked explicitly: Special is reachable
            expect(optionValues).toContain('Special');
        });

        // The description panel is owned by WeaponPropertyDescription
        // (.equipmentItems-weapon-property-description, rendered below the form
        // in EquipmentItems). The form must NOT render its own header-only
        // .weapon-property-description block — a refactor 65e878a leftover that
        // duplicated the panel's bold header.
        it('does not render a bare weapon-property description header when a property is selected', () => {
            render(<EquipmentFilterForm {...createProps({ category: 'Weapon', property: 'Finesse' })} />);
            expect(document.querySelector('.weapon-property-description')).not.toBeInTheDocument();
            expect(screen.queryByText(/Weapon Property/)).not.toBeInTheDocument();
         });

        it('renders no weapon-property description content when category is Weapon and property is All', () => {
            render(<EquipmentFilterForm {...createProps({ category: 'Weapon', property: 'All' })} />);
            expect(screen.queryByText(/Weapon Property/)).not.toBeInTheDocument();
         });

        it('renders no weapon-property description content when category is not Weapon', () => {
            render(<EquipmentFilterForm {...createProps({ category: 'Armor', property: 'Finesse' })} />);
            expect(screen.queryByText(/Weapon Property/)).not.toBeInTheDocument();
         });
      });

    describe('bookmarked filter', () => {
        it('calls setFilter and onFilterChange when bookmarked changes', () => {
            const props = createProps();
            render(<EquipmentFilterForm {...props} />);
            const bookmarkedSelect = document.querySelector('select[name="bookmarked"]');
            fireEvent.change(bookmarkedSelect, { target: { value: 'false' } });
            expect(props.setFilter).toHaveBeenCalledWith(expect.objectContaining({ bookmarked: 'false' }));
            expect(props.onFilterChange).toHaveBeenCalledWith(expect.objectContaining({ bookmarked: 'false' }));
         });

        it('bookmarked select offers the monster lane\'s three options', () => {
            render(<EquipmentFilterForm {...createProps()} />);
            const select = document.querySelector('select[name="bookmarked"]');
            expect(select.options.length).toBe(3);
            expect(Array.from(select.options).map((o) => o.value)).toEqual(['All', 'true', 'false']);
            expect(Array.from(select.options).map((o) => o.textContent)).toEqual(['All', 'Bookmarked Only', 'Not Bookmarked']);
         });

        it('reflects the new bookmarked values in the select', () => {
            const trueRender = render(<EquipmentFilterForm {...createProps({ bookmarked: 'true' })} />);
            expect(trueRender.container.querySelector('select[name="bookmarked"]')).toHaveValue('true');

            const falseRender = render(<EquipmentFilterForm {...createProps({ bookmarked: 'false' })} />);
            expect(falseRender.container.querySelector('select[name="bookmarked"]')).toHaveValue('false');
         });

        it("legacy 'Bookmarked' value displays as Bookmarked Only ('true'), not 'All'", () => {
            // The pre-parity UI persisted the literal 'Bookmarked'. Lanes
            // normalize it to 'true' on load, and the form's display-level
            // normalize is defense-in-depth, so the select reads back 'true'
            // (Bookmarked Only displayed) instead of falling back to index 0
            // ("All") and contradicting the list. No option carries the raw
            // legacy value.
            const { container } = render(<EquipmentFilterForm {...createProps({ bookmarked: 'Bookmarked' })} />);
            const select = container.querySelector('select[name="bookmarked"]');
            expect(Array.from(select.options).map((o) => o.value)).not.toContain('Bookmarked');
            expect(select).toHaveValue('true');
            expect(select.options[select.selectedIndex].textContent).toBe('Bookmarked Only');
         });
      });

    describe('multiple filter changes', () => {
        it('preserves existing filter values when one field changes', () => {
            const props = createProps({ name: 'bow', category: 'Weapon', bookmarked: 'Bookmarked' });
            render(<EquipmentFilterForm {...props} />);
            fireEvent.change(document.querySelector('select[name="range"]'), { target: { value: 'Ranged' } });
            expect(props.setFilter).toHaveBeenCalledWith({
                name: 'bow',
                category: 'Weapon',
                bookmarked: 'Bookmarked',
                property: 'All',
                range: 'Ranged',
             });
         });

        it('multiple sequential changes each trigger separate callbacks', () => {
            const props = createProps();
            render(<EquipmentFilterForm {...props} />);
            fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'sword' } });
            fireEvent.change(document.querySelector('select[name="category"]'), { target: { value: 'Weapon' } });
            expect(props.onFilterChange).toHaveBeenCalledTimes(2);
         });
      });

    describe('edge cases', () => {
        it('handles empty name filter', () => {
            render(<EquipmentFilterForm {...createProps({ name: '' })} />);
            expect(screen.getByLabelText('Name')).toHaveValue('');
         });

        it('handles undefined filter values', () => {
            const props = createProps();
            props.filter = { category: undefined, bookmarked: undefined, name: undefined, property: undefined, range: undefined };
            expect(() => render(<EquipmentFilterForm {...props} />)).not.toThrow();
         });

        it('does not show validation error for empty name', () => {
            render(<EquipmentFilterForm {...createProps({ name: '' })} />);
            expect(screen.queryByText(/Name should be less than 50 characters/)).not.toBeInTheDocument();
         });
      });
});
