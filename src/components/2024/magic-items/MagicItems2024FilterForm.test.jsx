import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import MagicItems2024FilterForm from './MagicItems2024FilterForm';

// Same data-read pattern as MagicItemCard.smoke.test.jsx: the Type dropdown's
// vocabulary must track the real data file, not a hand-maintained list.
const DATA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'public', 'data');
const readItems = () => JSON.parse(readFileSync(resolve(DATA_ROOT, 'magic-items.json'), 'utf8'));

describe('MagicItems2024FilterForm', () => {
    const createFilter = (overrides = {}) => ({
        bookmarked: 'All',
        attunement: 'All',
        name: '',
        rarity: 'All',
        type: 'All',
        ...overrides,
    });

    const mockSetFilter = vi.fn();
    const mockOnFilterChange = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders the filter form with correct class', () => {
        render(
            <MagicItems2024FilterForm
                filter={createFilter()}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        const form = document.querySelector('.filter-form');
        expect(form).toBeInTheDocument();
    });

    it('renders name input with correct value', () => {
        render(
            <MagicItems2024FilterForm
                filter={createFilter({ name: 'Sword' })}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        expect(screen.getByLabelText('Name')).toHaveValue('Sword');
    });

    it('shows validation error when name reaches 50 characters', () => {
        const longName = 'a'.repeat(50);
        render(
            <MagicItems2024FilterForm
                filter={createFilter({ name: longName })}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        expect(screen.getByText('Name should be less than 50 characters')).toBeInTheDocument();
    });

    // Boundary alignment (2026-12-10 QA): the alert fires at length >= 50,
    // so the input's maxLength is MAX_NAME_LENGTH (49) — typing can never
    // produce the alert state.
    it('renders the name input with maxLength aligned to the validation bound (49)', () => {
        render(
            <MagicItems2024FilterForm
                filter={createFilter()}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        expect(screen.getByLabelText('Name')).toHaveAttribute('maxlength', '49');
    });

    it('shows no validation error at the maximum typeable length (49 chars)', () => {
        render(
            <MagicItems2024FilterForm
                filter={createFilter({ name: 'a'.repeat(49) })}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        expect(screen.getByLabelText('Name')).toHaveValue('a'.repeat(49));
        expect(screen.queryByText('Name should be less than 50 characters')).not.toBeInTheDocument();
    });

    it('calls setFilter and onFilterChange when name changes', () => {
        render(
            <MagicItems2024FilterForm
                filter={createFilter()}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        const nameInput = screen.getByLabelText('Name');
        fireEvent.change(nameInput, { target: { value: 'Sword' } });
        expect(mockSetFilter).toHaveBeenCalled();
        expect(mockOnFilterChange).toHaveBeenCalled();
    });

    it('renders rarity select with correct options', () => {
        render(
            <MagicItems2024FilterForm
                filter={createFilter()}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        expect(screen.getByText('Rarity')).toBeInTheDocument();
        expect(screen.getByText('Common')).toBeInTheDocument();
        expect(screen.getByText('Legendary')).toBeInTheDocument();
    });

    it('calls setFilter and onFilterChange when rarity changes', () => {
        render(
            <MagicItems2024FilterForm
                filter={createFilter()}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        const raritySelect = screen.getByText('Rarity').closest('label').nextElementSibling;
        fireEvent.change(raritySelect, { target: { value: 'rare' } });
        expect(mockSetFilter).toHaveBeenCalled();
        expect(mockOnFilterChange).toHaveBeenCalled();
    });

    it('renders type select with correct options', () => {
        render(
            <MagicItems2024FilterForm
                filter={createFilter()}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        expect(screen.getByText('Type')).toBeInTheDocument();
        expect(screen.getByText('Wondrous Item')).toBeInTheDocument();
        expect(screen.getByText('Weapon')).toBeInTheDocument();
    });

    it('calls setFilter and onFilterChange when type changes', () => {
        render(
            <MagicItems2024FilterForm
                filter={createFilter()}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        const typeSelect = screen.getByText('Type').closest('label').nextElementSibling;
        fireEvent.change(typeSelect, { target: { value: 'Wand' } });
        expect(mockSetFilter).toHaveBeenCalled();
        expect(mockOnFilterChange).toHaveBeenCalled();
    });

    // Regression: bug-magic-items-type-filter-vocabulary — the hardcoded Type
    // option list had drifted from magic-items.json: Potion (28 items) and
    // Shield (5 items) had no option (33 items unreachable through the Type
    // axis), while Artifact was offered — but artifact is a RARITY (covered by
    // the Rarity dropdown), not a type, so that option always returned 0 cards.
    // The dropdown's option values must equal the unique `type` values in the
    // data file, in both directions.
    it('type select options match the unique type values in magic-items.json', () => {
        const { container } = render(
            <MagicItems2024FilterForm
                filter={createFilter()}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        const typeSelect = container.querySelector('select[name="type"]');
        const dataTypes = [...new Set(readItems().map((item) => item.type))];
        const optionValues = Array.from(typeSelect.options).map((o) => o.value);
        // First option is the "All" sentinel; the rest are exactly the data types
        expect(optionValues[0]).toBe('All');
        expect(optionValues.slice(1).sort()).toEqual([...dataTypes].sort());
        // The documented drift, locked explicitly: Potion/Shield reachable,
        // the dead Artifact option gone
        expect(optionValues).toContain('Potion');
        expect(optionValues).toContain('Shield');
        expect(optionValues).not.toContain('Artifact');
    });

    it('renders attunement select with correct options', () => {
        render(
            <MagicItems2024FilterForm
                filter={createFilter()}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        expect(screen.getByText('Attunement')).toBeInTheDocument();
        expect(screen.getByText('Required')).toBeInTheDocument();
        expect(screen.getByText('Not Required')).toBeInTheDocument();
    });

    it('calls setFilter and onFilterChange when attunement changes', () => {
        render(
            <MagicItems2024FilterForm
                filter={createFilter()}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        const attunementSelect = screen.getByText('Attunement').closest('label').nextElementSibling;
        fireEvent.change(attunementSelect, { target: { value: 'Required' } });
        expect(mockSetFilter).toHaveBeenCalled();
        expect(mockOnFilterChange).toHaveBeenCalled();
    });

    it('renders bookmarked select with the monster lane\'s three options', () => {
        render(
            <MagicItems2024FilterForm
                filter={createFilter()}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        expect(screen.getByText('Bookmarked', { selector: 'label' })).toBeInTheDocument();
        const bookmarkedSelect = screen.getByText('Bookmarked', { selector: 'label' }).closest('label').nextElementSibling;
        expect(bookmarkedSelect).toHaveValue('All');
        expect(Array.from(bookmarkedSelect.options).map((o) => o.value)).toEqual(['All', 'true', 'false']);
        expect(Array.from(bookmarkedSelect.options).map((o) => o.textContent)).toEqual(['All', 'Bookmarked Only', 'Not Bookmarked']);
    });

    it("legacy 'Bookmarked' value displays as Bookmarked Only ('true'), not 'All'", () => {
        // The pre-parity UI persisted the literal 'Bookmarked'. Lanes
        // normalize it to 'true' on load, and the form's display-level
        // normalize is defense-in-depth, so the select reads back 'true'
        // (Bookmarked Only displayed) instead of falling back to index 0
        // ("All") and contradicting the list. No option carries the raw
        // legacy value.
        const { container } = render(
            <MagicItems2024FilterForm
                filter={createFilter({ bookmarked: 'Bookmarked' })}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        const bookmarkedSelect = container.querySelector('select[name="bookmarked"]');
        expect(Array.from(bookmarkedSelect.options).map((o) => o.value)).not.toContain('Bookmarked');
        expect(bookmarkedSelect).toHaveValue('true');
        expect(bookmarkedSelect.options[bookmarkedSelect.selectedIndex].textContent).toBe('Bookmarked Only');
    });

    it('calls setFilter and onFilterChange when bookmarked changes', () => {
        render(
            <MagicItems2024FilterForm
                filter={createFilter()}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        const bookmarkedSelect = screen.getByText('Bookmarked', { selector: 'label' }).closest('label').nextElementSibling;
        fireEvent.change(bookmarkedSelect, { target: { value: 'false' } });
        expect(mockSetFilter).toHaveBeenCalledWith(expect.objectContaining({ bookmarked: 'false' }));
        expect(mockOnFilterChange).toHaveBeenCalledWith(expect.objectContaining({ bookmarked: 'false' }));
    });

    it('keeps the name pattern in sync with characters that appear in magic item names', () => {
        render(
            <MagicItems2024FilterForm
                filter={createFilter({ name: "Daern's Instant Fortress" })}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        const input = screen.getByLabelText('Name');
        expect(input).toHaveAttribute('pattern', String.raw`[A-Za-z0-9 \(\)',+'\-]+`);
        expect(input.validity.valid).toBe(true);
    });

    it('marks names with characters outside magic-item-name data invalid', () => {
        render(
            <MagicItems2024FilterForm
                filter={createFilter({ name: '!!!' })}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        expect(screen.getByLabelText('Name').validity.valid).toBe(false);
    });

    it('prevents implicit form submission so Enter never reloads the SPA', () => {
        render(
            <MagicItems2024FilterForm
                filter={createFilter()}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );
        const form = document.querySelector('form');
        const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
        form.dispatchEvent(submitEvent);
        expect(submitEvent.defaultPrevented).toBe(true);
    });
});
