// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SelectFilter from './SelectFilter';

describe('SelectFilter', () => {
    const onChange = vi.fn();
    const objectOptions = [
        { value: 'all', label: 'All' },
        { value: 'beast', label: 'Beast' },
        { value: 'humanoid', label: 'Humanoid' },
    ];

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders the label text associated with the select via htmlFor/id', () => {
        render(<SelectFilter label="Type" name="type" value="beast" options={objectOptions} onChange={onChange} />);
        expect(screen.getByText('Type')).toBeInTheDocument();
        // The select carries id={name} so the label's htmlFor association resolves.
        expect(screen.getByLabelText('Type')).toHaveAttribute('name', 'type');
    });

    it('focuses the select when its label is clicked', async () => {
        const user = userEvent.setup();
        render(<SelectFilter label="Type" name="type" value="beast" options={objectOptions} onChange={onChange} />);
        const select = screen.getByLabelText('Type');
        await user.click(screen.getByText('Type'));
        expect(document.activeElement).toBe(select);
    });

    it('renders one option per entry, labelled from the option label, with the current value selected', () => {
        render(<SelectFilter label="Type" name="type" value="beast" options={objectOptions} onChange={onChange} />);
        const select = screen.getByRole('combobox');
        expect(Array.from(select.options).map((option) => option.label)).toEqual(['All', 'Beast', 'Humanoid']);
        expect(select).toHaveValue('beast');
    });

    it('calls onChange with the newly selected value', () => {
        render(<SelectFilter label="Type" name="type" value="beast" options={objectOptions} onChange={onChange} />);
        fireEvent.change(screen.getByRole('combobox'), { target: { value: 'humanoid' } });
        expect(onChange).toHaveBeenCalledWith('humanoid');
    });

    it('falls back to the first option when the value matches no option', () => {
        render(<SelectFilter label="Type" name="type" value="unknown" options={objectOptions} onChange={onChange} />);
        expect(screen.getByRole('combobox')).toHaveValue('all');
    });

    it('uses each string option as both its value and label', () => {
        render(<SelectFilter label="Size" name="size" value="Medium" options={['Tiny', 'Small', 'Medium']} onChange={onChange} />);
        const select = screen.getByRole('combobox');
        expect(Array.from(select.options).map((option) => [option.value, option.label])).toEqual([
            ['Tiny', 'Tiny'],
            ['Small', 'Small'],
            ['Medium', 'Medium'],
        ]);
        expect(select).toHaveValue('Medium');
    });

    it('calls onChange with the selected string for string options', () => {
        render(<SelectFilter label="Size" name="size" value="Medium" options={['Tiny', 'Small', 'Medium']} onChange={onChange} />);
        fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Small' } });
        expect(onChange).toHaveBeenCalledWith('Small');
    });
});
