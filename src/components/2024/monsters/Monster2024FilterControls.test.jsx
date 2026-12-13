// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import FilterControls from './Monster2024FilterControls';

// No mocks: SelectFilter and NameInput are thin, tested in their own files,
// and rendering them for real keeps the wiring checks honest. The component
// never imported dataService (the old mock here was dead). Coverage split:
// CR/XP numeric pass-through lives in Monster2024FilterControls.crDecimals
// .test.jsx; the Type option vocabulary in ...typeVocabulary.test.jsx. What
// is unique here is that each control binds to the right filter field.
describe('Monster2024FilterControls', () => {
    const updateFilter = vi.fn();

    beforeEach(() => {
        updateFilter.mockClear();
    });

    const renderControls = (filter = {}) =>
        render(<FilterControls filter={filter} updateFilter={updateFilter} />);

    const control = (container, name) => container.querySelector(`[name="${name}"]`);

    it('renders every filter control, defaulting selects to All and inputs to empty', () => {
        const { container } = renderControls();
        expect(control(container, 'name')).toBeInTheDocument();
        for (const name of ['size', 'type', 'bookmarked']) {
            expect(control(container, name)).toHaveValue('All');
        }
        // number inputs: toHaveValue compares valueAsNumber, so check the raw string
        for (const name of ['challengeRatingMin', 'challengeRatingMax', 'xpMin', 'xpMax']) {
            expect(control(container, name).value).toBe('');
        }
    });

    it('reflects the current filter state in the controls', () => {
        const { container } = renderControls({
            name: 'Owlbear',
            size: 'Huge',
            type: 'Beast',
            bookmarked: 'true',
            challengeRatingMin: 2.5,
            xpMax: 100000,
        });
        expect(control(container, 'name')).toHaveValue('Owlbear');
        expect(control(container, 'size')).toHaveValue('Huge');
        expect(control(container, 'type')).toHaveValue('Beast');
        expect(control(container, 'bookmarked')).toHaveValue('true');
        expect(control(container, 'challengeRatingMin').value).toBe('2.5');
        expect(control(container, 'xpMax').value).toBe('100000');
    });

    it('wires each select to its own filter field', () => {
        const { container } = renderControls();
        const selectChanges = [
            ['size', 'Medium'],
            ['type', 'Swarm'],
            ['bookmarked', 'true'],
        ];
        for (const [name, value] of selectChanges) {
            fireEvent.change(control(container, name), { target: { value } });
            expect(updateFilter).toHaveBeenCalledWith(name, value);
        }
    });
});