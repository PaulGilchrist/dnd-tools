import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import MagicItems2024FilterForm from './MagicItems2024FilterForm';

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
