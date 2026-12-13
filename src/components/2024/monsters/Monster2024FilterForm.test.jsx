// @maintained-by-ai 2026-12-12
import { describe, it, expect } from 'vitest';
import { render, within } from '@testing-library/react';
import Monster2024FilterForm from './Monster2024FilterForm';

describe('Monster2024FilterForm', () => {
    it('renders its children inside a real form carrying the filter-form class', () => {
        const { container } = render(
            <Monster2024FilterForm>
                <input type="text" name="name" aria-label="Monster name" />
            </Monster2024FilterForm>
        );
        // Matches only if the element is BOTH a <form> AND classed .filter-form.
        const form = container.querySelector('form.filter-form');
        expect(form).toBeInTheDocument();
        expect(within(form).getByRole('textbox', { name: 'Monster name' })).toBeInTheDocument();
    });

    it('prevents implicit form submission so Enter in a filter input never reloads the SPA', () => {
        const { container } = render(
            <Monster2024FilterForm>
                <input type="text" name="name" />
            </Monster2024FilterForm>
        );
        const form = container.querySelector('form');
        const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
        form.dispatchEvent(submitEvent);
        expect(submitEvent.defaultPrevented).toBe(true);
    });
});