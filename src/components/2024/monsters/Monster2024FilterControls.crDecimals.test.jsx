import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import FilterControls from './Monster2024FilterControls';

vi.mock('../../../components/monsters/SelectFilter', () => ({
    default: vi.fn(({ label }) => <div>{label}</div>),
}));

vi.mock('../../../components/monsters/NameInput', () => ({
    default: vi.fn(() => <div>NameInput</div>),
}));

// Regression: the CR inputs declare step="0.25" but the change handlers used
// to run parseInt(value, 10), truncating fractional CRs (2.5 -> 2, 0.5 -> 0)
// and storing NaN on clear (JSON-serialized as null). The handlers must now
// pass decimals through via Number() and store '' for an emptied field, which
// useMonsterFilter's showMonster treats as the documented default.
describe('Monster2024FilterControls — CR/XP numeric inputs', () => {
    const mockUpdateFilter = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    const renderControls = (filter = {}) =>
        render(<FilterControls filter={filter} updateFilter={mockUpdateFilter} />);

    const changeInput = (name, value) => {
        fireEvent.change(document.querySelector(`input[name="${name}"]`), { target: { value } });
    };

    it('passes a fractional challenge rating max through untruncated', () => {
        renderControls({ challengeRatingMax: 30 });
        changeInput('challengeRatingMax', '2.5');
        expect(mockUpdateFilter).toHaveBeenCalledWith('challengeRatingMax', 2.5);
    });

    it('passes 0.5 through untruncated (parseInt used to snap it to 0)', () => {
        renderControls({ challengeRatingMax: 30 });
        changeInput('challengeRatingMax', '0.5');
        expect(mockUpdateFilter).toHaveBeenCalledWith('challengeRatingMax', 0.5);
    });

    it('passes a step-precision fractional challenge rating min through', () => {
        renderControls({ challengeRatingMin: 0 });
        changeInput('challengeRatingMin', '0.25');
        expect(mockUpdateFilter).toHaveBeenCalledWith('challengeRatingMin', 0.25);
    });

    it('renders fractional CR filter values without truncating them', () => {
        renderControls({ challengeRatingMin: 0.25, challengeRatingMax: 2.5 });
        expect(document.querySelector('input[name="challengeRatingMin"]').value).toBe('0.25');
        expect(document.querySelector('input[name="challengeRatingMax"]').value).toBe('2.5');
    });

    it('stores an emptied CR field as empty string, never NaN (which serializes to null)', () => {
        renderControls({ challengeRatingMin: 0, challengeRatingMax: 30 });
        changeInput('challengeRatingMax', '');
        expect(mockUpdateFilter).toHaveBeenCalledWith('challengeRatingMax', '');
        expect(mockUpdateFilter.mock.calls.every(([, value]) => !Number.isNaN(value))).toBe(true);
    });

    it('stores emptied XP fields as empty string, never NaN', () => {
        renderControls({ xpMin: 0, xpMax: 150000 });
        changeInput('xpMin', '');
        changeInput('xpMax', '');
        expect(mockUpdateFilter).toHaveBeenCalledWith('xpMin', '');
        expect(mockUpdateFilter).toHaveBeenCalledWith('xpMax', '');
    });

    it('still passes whole-number CR and XP values through', () => {
        renderControls({});
        changeInput('challengeRatingMin', '5');
        changeInput('xpMax', '150000');
        expect(mockUpdateFilter).toHaveBeenCalledWith('challengeRatingMin', 5);
        expect(mockUpdateFilter).toHaveBeenCalledWith('xpMax', 150000);
    });
});