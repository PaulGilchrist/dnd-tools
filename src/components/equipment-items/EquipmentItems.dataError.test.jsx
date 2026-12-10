import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EquipmentItems from './EquipmentItems';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

// Regression (empty-state-parity follow-up to
// bug-data-fetch-failure-silent-empty-state): equipment was the deferred
// lane — a failed data fetch rendered a silent empty list. The hook has
// carried error/retry since the fix; this lane now renders the distinct
// error state, and the new genuine-zero-match empty state must NEVER appear
// for a failed fetch. Mock setup mirrors the sibling *.dataError.test.jsx
// files.
const useEquipmentState = { data: null, loading: false, error: null, retry: vi.fn() };
const useWeaponPropertiesState = { data: [], loading: false };

vi.mock('../../data/dataService', () => ({
    useEquipment: vi.fn(() => useEquipmentState),
    useWeaponProperties: vi.fn(() => useWeaponPropertiesState),
}));

vi.mock('../../data/utils', () => ({
    scrollIntoView: vi.fn(),
}));

vi.mock('../../utils/localStorage', async (importOriginal) => {
    // importOriginal + selective overrides (playbook recipe): the REAL
    // sanitizeFilter/keys flow through; only the storage functions are
    // replaced with inert vi.fn instances.
    const actual = await importOriginal();
    return {
        ...actual,
        getLocalStorageItem: vi.fn(() => null),
        getLocalStorageList: vi.fn(() => []),
        setLocalStorageItem: vi.fn(),
        removeLocalStorageItem: vi.fn(),
        getLocalStorageString: vi.fn(() => null),
        setLocalStorageString: vi.fn(),
    };
});

vi.mock('./EquipmentFilterForm', () => ({
    default: vi.fn(() => <div data-testid="equipment-filter-form" />),
}));

vi.mock('./WeaponPropertyDescription', () => ({
    default: vi.fn(() => <div data-testid="weapon-property-description" />),
}));

vi.mock('./EquipmentItemList', () => ({
    default: vi.fn(() => <div data-testid="equipment-item-list" />),
}));

const wrap = (ui) => (
    <RuleVersionProvider>
        <MemoryRouter>{ui}</MemoryRouter>
    </RuleVersionProvider>
);

describe('EquipmentItems — data fetch failure', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        useEquipmentState.data = null;
        useEquipmentState.loading = false;
        useEquipmentState.error = null;
        useEquipmentState.retry = vi.fn();
        useWeaponPropertiesState.data = [];
        useWeaponPropertiesState.loading = false;
    });

    it('renders a distinct error state when the data fetch fails', () => {
        useEquipmentState.error = new Error('The operation was aborted.');

        render(wrap(<EquipmentItems />));

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent('Could not load equipment items');
        expect(alert).toHaveTextContent('Check your connection and try again.');
    });

    it('does NOT render the filter-empty state or the lane chrome on a fetch failure', () => {
        useEquipmentState.error = new Error('The operation was aborted.');

        render(wrap(<EquipmentItems />));

        // The error state replaces the lane (same as loading) — the new
        // genuine-zero-match empty state must NOT appear for a failed fetch.
        expect(screen.queryByText(/No equipment items match your filters/i)).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /reset filters/i })).not.toBeInTheDocument();
        expect(screen.queryByTestId('equipment-filter-form')).not.toBeInTheDocument();
        expect(screen.queryByTestId('equipment-item-list')).not.toBeInTheDocument();
    });

    it('Try again triggers the data retry', () => {
        useEquipmentState.error = new Error('The operation was aborted.');

        render(wrap(<EquipmentItems />));

        fireEvent.click(screen.getByRole('button', { name: /try again/i }));
        expect(useEquipmentState.retry).toHaveBeenCalledTimes(1);
    });

    // Regression: bug-print-state-notice-buttons-leak — the error-state button
    // renders inside .state-message OUTSIDE any .card, so print.css's
    // .card-scoped hide rules never reached it and the interactive button
    // printed. The no-print utility class (print.css: body .no-print
    // { display: none }) is the lock; the message text still prints.
    it('marks the "Try again" button no-print so it stays out of print output', () => {
        useEquipmentState.error = new Error('The operation was aborted.');

        render(wrap(<EquipmentItems />));

        expect(screen.getByRole('button', { name: /try again/i })).toHaveClass('no-print');
    });
});