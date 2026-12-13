// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, within } from '@testing-library/react';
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

    const renderForm = (overrides = {}) =>
        render(
            <MagicItems2024FilterForm
                filter={createFilter(overrides)}
                setFilter={mockSetFilter}
                onFilterChange={mockOnFilterChange}
            />
        );

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it.each([
        ['name', 'Sword'],
        ['rarity', 'rare'],
        ['type', 'Wand'],
        ['attunement', 'Required'],
        ['bookmarked', 'false'],
    ])('%s change calls setFilter and onFilterChange with the updated filter', (field, value) => {
        const base = createFilter();
        const { container } = renderForm();
        fireEvent.change(container.querySelector(`[name="${field}"]`), { target: { value } });
        // The new filter carries the changed field AND every other field intact.
        const expected = expect.objectContaining({ ...base, [field]: value });
        expect(mockSetFilter).toHaveBeenCalledWith(expected);
        expect(mockOnFilterChange).toHaveBeenCalledWith(expected);
    });

    it('keeps the name boundary consistent: typing caps at 49 chars, the alert only fires at 50', () => {
        // Boundary alignment (2026-12-10 QA): the alert fires at length >= 50,
        // so the input's maxLength is MAX_NAME_LENGTH (49) — typing can never
        // produce the alert state. The alert remains defense-in-depth for
        // values that bypass the input (URL/storage), rendered here at 50.
        const at49 = renderForm({ name: 'a'.repeat(49) });
        expect(within(at49.container).queryByText('Name should be less than 50 characters')).not.toBeInTheDocument();
        expect(at49.container.querySelector('#name')).toHaveAttribute('maxlength', '49');

        const at50 = renderForm({ name: 'a'.repeat(50) });
        expect(within(at50.container).getByText('Name should be less than 50 characters')).toBeInTheDocument();
    });

    // Regression: bug-magic-items-type-filter-vocabulary — the hardcoded Type
    // option list had drifted from magic-items.json: Potion (28 items) and
    // Shield (5 items) had no option (33 items unreachable through the Type
    // axis), while Artifact was offered — but artifact is a RARITY (covered by
    // the Rarity dropdown), not a type, so that option always returned 0 cards.
    // The dropdown's option values must equal the unique `type` values in the
    // data file, in both directions.
    it('type select options match the unique type values in magic-items.json', () => {
        const { container } = renderForm();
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

    it('renders the rarity and attunement selects with the shared filter vocabulary', () => {
        // Rarity is the one axis whose option VALUES differ from their labels
        // (data carries lowercase rarity strings; labels are title case), so
        // both lists are pinned — they are the values persisted to URLs.
        const { container } = renderForm();
        const optionLists = (name) => {
            const select = container.querySelector(`select[name="${name}"]`);
            return {
                values: Array.from(select.options).map((o) => o.value),
                labels: Array.from(select.options).map((o) => o.textContent),
            };
        };
        expect(optionLists('rarity').values).toEqual(['All', 'common', 'uncommon', 'rare', 'very rare', 'legendary', 'artifact']);
        expect(optionLists('rarity').labels).toEqual(['All', 'Common', 'Uncommon', 'Rare', 'Very Rare', 'Legendary', 'Artifact']);
        expect(optionLists('attunement').values).toEqual(['All', 'Required', 'Not Required']);
    });

    it('wires the bookmarked select to the shared 3-option vocabulary, displaying legacy "Bookmarked" as Bookmarked Only', () => {
        const { container } = renderForm();
        const bookmarkedSelect = container.querySelector('select[name="bookmarked"]');
        expect(bookmarkedSelect).toHaveValue('All');
        expect(Array.from(bookmarkedSelect.options).map((o) => o.value)).toEqual(['All', 'true', 'false']);
        expect(Array.from(bookmarkedSelect.options).map((o) => o.textContent)).toEqual(['All', 'Bookmarked Only', 'Not Bookmarked']);

        // The pre-parity UI persisted the literal 'Bookmarked'. The form's
        // display-level normalize is defense-in-depth (lanes normalize on
        // load), so the select reads back 'true' (Bookmarked Only displayed)
        // instead of falling back to index 0 ("All") and contradicting the list.
        const legacy = renderForm({ bookmarked: 'Bookmarked' });
        const legacySelect = legacy.container.querySelector('select[name="bookmarked"]');
        expect(Array.from(legacySelect.options).map((o) => o.value)).not.toContain('Bookmarked');
        expect(legacySelect).toHaveValue('true');
    });

    it('name pattern accepts every character used in magic-item names and rejects others', () => {
        const { container } = renderForm();
        const pattern = container.querySelector('#name').getAttribute('pattern');
        const patternRe = new RegExp(`^(?:${pattern})$`);
        const dataChars = [...new Set(readItems().flatMap((item) => [...item.name]))];
        // Behavior, not the literal regex: whatever characters the data file
        // uses, the input's pattern must accept them (e.g. "Daern's Instant Fortress").
        expect(dataChars.filter((ch) => !patternRe.test(ch))).toEqual([]);

        // A name outside the data's character set is flagged invalid.
        const bad = renderForm({ name: '!!!' });
        expect(bad.container.querySelector('#name').validity.valid).toBe(false);
    });

    it('prevents implicit form submission so Enter never reloads the SPA', () => {
        const { container } = renderForm();
        const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
        container.querySelector('form').dispatchEvent(submitEvent);
        expect(submitEvent.defaultPrevented).toBe(true);
    });
});