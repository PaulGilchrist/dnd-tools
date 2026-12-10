import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation, useNavigationType } from 'react-router-dom';
import LegacyRedirect from './LegacyRedirect';

const LocationProbe = () => {
    const location = useLocation();
    const navigationType = useNavigationType();
    return (
        <div>
            <div data-testid="location-path">{location.pathname}</div>
            <div data-testid="location-search">{location.search}</div>
            <div data-testid="navigation-type">{navigationType}</div>
        </div>
    );
};

const renderFrom = (initialPath) =>
    render(
        <MemoryRouter initialEntries={[initialPath]}>
            <Routes>
                <Route path="/2024/spells" element={<LegacyRedirect to="/spells" />} />
                <Route path="/2024/backgrounds" element={<LegacyRedirect to="/2024/rules/backgrounds" />} />
                <Route path="/spells" element={<LocationProbe />} />
                <Route path="/2024/rules/backgrounds" element={<LocationProbe />} />
            </Routes>
        </MemoryRouter>
    );

describe('LegacyRedirect', () => {
    it('forwards the incoming query string to the target route', () => {
        renderFrom('/2024/spells?index=fireball');

        expect(screen.getByTestId('location-path')).toHaveTextContent('/spells');
        expect(screen.getByTestId('location-search')).toHaveTextContent('?index=fireball');
    });

    it('forwards multiple query params (copy-link share URLs)', () => {
        renderFrom('/2024/spells?index=fireball&level=3&school=evocation');

        expect(screen.getByTestId('location-search')).toHaveTextContent(
            '?index=fireball&level=3&school=evocation'
        );
    });

    it('redirects cleanly when the legacy URL carries no query string', () => {
        renderFrom('/2024/spells');

        expect(screen.getByTestId('location-path')).toHaveTextContent('/spells');
        expect(screen.getByTestId('location-search')).toHaveTextContent('');
    });

    it('preserves the query string on the same-page /2024 normalization redirects', () => {
        renderFrom('/2024/backgrounds?index=charlatan');

        expect(screen.getByTestId('location-path')).toHaveTextContent('/2024/rules/backgrounds');
        expect(screen.getByTestId('location-search')).toHaveTextContent('?index=charlatan');
    });

    it('replaces the history entry instead of pushing a new one', () => {
        renderFrom('/2024/spells?index=fireball');

        expect(screen.getByTestId('navigation-type')).toHaveTextContent('REPLACE');
    });
});