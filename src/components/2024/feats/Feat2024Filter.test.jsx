// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import Feat2024Filter from './Feat2024Filter';

describe('Feat2024Filter', () => {
    const createFilter = (overrides = {}) => ({
        name: '',
        type: 'All',
        repeatable: 'All',
        minLevel: 0,
        abilityScore: 'All',
        ...overrides,
    });

    const mockOnFilterChange = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    // Each control must reflect its current value (controlled binding) and emit
    // the EXACT filter object on change — proving sibling fields are preserved.
    const fieldCases = [
        {
            label: 'Name',
            filter: createFilter({ name: 'Alert' }),
            currentValue: 'Alert',
            changeTo: 'Skill Expert',
            expected: { name: 'Skill Expert' },
        },
        {
            label: 'Type',
            filter: createFilter({ type: 'Origin Feat' }),
            currentValue: 'Origin Feat',
            changeTo: 'Epic Boon Feat',
            expected: { type: 'Epic Boon Feat' },
        },
        {
            label: 'Repeatable',
            filter: createFilter({ repeatable: 'Yes' }),
            currentValue: 'Yes',
            changeTo: 'No',
            expected: { repeatable: 'No' },
        },
        {
            label: 'Min Level (feat requires)',
            filter: createFilter({ minLevel: 7 }),
            currentValue: 7,
            changeTo: '4',
            expected: { minLevel: 4 },
            // Empty input must coerce to 0 (parseInt guard), never NaN.
            second: { changeTo: '', expected: { minLevel: 0 } },
        },
        {
            label: 'Ability Score Prerequisite',
            filter: createFilter({ abilityScore: 'Constitution' }),
            currentValue: 'Constitution',
            changeTo: 'Charisma',
            expected: { abilityScore: 'Charisma' },
        },
    ];

    it.each(fieldCases)('reflects the current $label value and emits an exact update when it changes', ({
        label,
        filter,
        currentValue,
        changeTo,
        expected,
        second,
    }) => {
        render(<Feat2024Filter filter={filter} onFilterChange={mockOnFilterChange} />);
        const control = screen.getByLabelText(label);
        expect(control).toHaveValue(currentValue);

        fireEvent.change(control, { target: { value: changeTo } });
        expect(mockOnFilterChange).toHaveBeenCalledWith({ ...filter, ...expected });

        if (second) {
            fireEvent.change(control, { target: { value: second.changeTo } });
            expect(mockOnFilterChange).toHaveBeenCalledWith({ ...filter, ...second.expected });
        }
    });

    it('offers the full option list for every select', () => {
        render(<Feat2024Filter filter={createFilter()} onFilterChange={mockOnFilterChange} />);
        const optionsOf = (label) =>
            within(screen.getByLabelText(label))
                .getAllByRole('option')
                .map((option) => option.textContent);

        expect(optionsOf('Type')).toEqual([
            'All',
            'General Feat',
            'Fighting Style Feat',
            'Origin Feat',
            'Epic Boon Feat',
        ]);
        expect(optionsOf('Repeatable')).toEqual(['All', 'Yes', 'No']);
        expect(optionsOf('Ability Score Prerequisite')).toEqual([
            'All',
            'Strength',
            'Dexterity',
            'Constitution',
            'Intelligence',
            'Wisdom',
            'Charisma',
        ]);
    });

    // 2026-12-13 QA backlog (run 70): the minLevel and abilityScore axes match
    // the FEAT's prerequisites (showFeat: prerequisites.level /
    // prerequisites.ability_scores) — NOT character eligibility or
    // ability-score-increase benefits. The label text must disclose that.
    it('discloses prerequisite semantics on the level and ability-score labels', () => {
        render(<Feat2024Filter filter={createFilter()} onFilterChange={mockOnFilterChange} />);
        expect(screen.getByLabelText('Min Level (feat requires)')).toBeInTheDocument();
        expect(screen.getByLabelText('Ability Score Prerequisite')).toBeInTheDocument();
    });
});