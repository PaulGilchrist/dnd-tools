import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import NotFound from './NotFound';

const renderAt = (path) =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/spells" element={<div>Spells page</div>} />
                <Route path="*" element={<NotFound />} />
            </Routes>
        </MemoryRouter>
    );

describe('NotFound', () => {
    it('renders the "Page not found" state on an unknown route', () => {
        renderAt('/this-route-does-not-exist');

        expect(screen.getByText('Page not found')).toBeInTheDocument();
        expect(screen.getByText('The page you are looking for does not exist.')).toBeInTheDocument();
    });

    it('offers a link back to the home (spells) route', () => {
        renderAt('/this-route-does-not-exist');

        const link = screen.getByRole('link', { name: /Back to Spells/i });
        expect(link).toHaveAttribute('href', '/spells');
    });

    it('navigates to the spells route when the link is clicked', async () => {
        const user = userEvent.setup();
        renderAt('/this-route-does-not-exist');

        await user.click(screen.getByRole('link', { name: /Back to Spells/i }));

        expect(screen.getByText('Spells page')).toBeInTheDocument();
        expect(screen.queryByText('Page not found')).not.toBeInTheDocument();
    });
});