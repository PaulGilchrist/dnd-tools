// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import NameInput from './NameInput';

describe('NameInput', () => {
    const defaultProps = {
        filter: { name: '' },
        updateFilter: vi.fn(),
    };

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('associates the label with the name input', () => {
        render(<NameInput {...defaultProps} />);
        expect(screen.getByLabelText('Name')).toBeInTheDocument();
    });

    // Boundary alignment (2026-12-10 QA): the alert fires at length >= 50,
    // so the input's maxLength is MAX_NAME_LENGTH (49) — typing can never
    // produce the alert state.
    it('renders the name input with maxLength aligned to the validation bound (49)', () => {
        render(<NameInput {...defaultProps} />);
        expect(screen.getByLabelText('Name')).toHaveAttribute('maxlength', '49');
    });

    it.each([
        ["Will-o'-Wisp", 'apostrophe and hyphen'],
        ['Yuan-ti Malison (Type 1)', 'parens and digits'],
        ['Lizard King/Queen', 'slash'],
    ])('treats the monster name %s (%s) as valid', (name) => {
        render(<NameInput {...{ ...defaultProps, filter: { name } }} />);
        expect(screen.getByLabelText('Name').validity.valid).toBe(true);
    });

    it('marks names with characters outside monster-name data invalid', () => {
        render(<NameInput {...{ ...defaultProps, filter: { name: '!!!' } }} />);
        expect(screen.getByLabelText('Name').validity.valid).toBe(false);
    });

    it('renders input with filter name value', () => {
        render(<NameInput {...{ ...defaultProps, filter: { name: 'goblin' } }} />);
        expect(screen.getByDisplayValue('goblin')).toBeInTheDocument();
    });

    it('calls updateFilter when name changes under the max length', () => {
        render(<NameInput {...defaultProps} />);
        fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'orc' } });
        expect(defaultProps.updateFilter).toHaveBeenCalledWith('name', 'orc');
    });

    it('calls updateFilter for name at exactly the max length (49)', () => {
        render(<NameInput {...defaultProps} />);
        const atLimit = 'a'.repeat(49);
        fireEvent.change(screen.getByLabelText('Name'), { target: { value: atLimit } });
        expect(defaultProps.updateFilter).toHaveBeenCalledWith('name', atLimit);
    });

    it.each([50, 55])('does not call updateFilter when name is %i characters', (length) => {
        render(<NameInput {...defaultProps} />);
        fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'a'.repeat(length) } });
        expect(defaultProps.updateFilter).not.toHaveBeenCalled();
    });

    it('shows validation error and invalid styling when name exceeds the max length', () => {
        const { container } = render(
            <NameInput {...{ ...defaultProps, filter: { name: 'a'.repeat(50) } }} />
        );
        expect(screen.getByText('Name should be less than 50 characters')).toBeInTheDocument();
        expect(container.querySelector('.has-error.invalid')).toBeInTheDocument();
    });

    it('shows no validation error at the maximum typeable length (49 chars)', () => {
        const { container } = render(
            <NameInput {...{ ...defaultProps, filter: { name: 'a'.repeat(49) } }} />
        );
        expect(screen.queryByText('Name should be less than 50 characters')).not.toBeInTheDocument();
        expect(container.querySelector('.has-error.invalid')).not.toBeInTheDocument();
    });

    it('synchronizes input value when filter.name prop changes', () => {
        const { rerender } = render(<NameInput {...defaultProps} />);
        rerender(<NameInput {...{ ...defaultProps, filter: { name: 'updated' } }} />);
        expect(screen.getByDisplayValue('updated')).toBeInTheDocument();
    });
});