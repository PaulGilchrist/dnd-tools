// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation, useNavigationType } from 'react-router-dom';
import LegacyRedirect from './LegacyRedirect';

// LegacyRedirect reads useRuleVersion() to auto-switch the version on
// /2024/* sources (sibling convention: mutable-state mock object — the
// "mock" name prefix is what Vitest's hoisting allows inside vi.mock).
const mockRuleVersionState = { setRuleVersion: vi.fn() };

vi.mock('../../context/RuleVersionContext', () => ({
    useRuleVersion: () => mockRuleVersionState,
}));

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
                <Route path="/" element={<LegacyRedirect to="/spells" />} />
                <Route path="/2024/spells" element={<LegacyRedirect to="/spells" />} />
                <Route path="/2024/backgrounds" element={<LegacyRedirect to="/2024/rules/backgrounds" />} />
                <Route path="/spells" element={<LocationProbe />} />
                <Route path="/2024/rules/backgrounds" element={<LocationProbe />} />
            </Routes>
        </MemoryRouter>
    );

describe('LegacyRedirect', () => {
    beforeEach(() => {
        mockRuleVersionState.setRuleVersion = vi.fn();
    });

    it('redirects a legacy /2024/* URL to the unified lane, preserving the query string', () => {
        renderFrom('/2024/spells?index=fireball&level=3&school=evocation');

        expect(screen.getByTestId('location-path')).toHaveTextContent('/spells');
        expect(screen.getByTestId('location-search')).toHaveTextContent(
            '?index=fireball&level=3&school=evocation'
        );
    });

    it('auto-switches the rule version to 2024 for a /2024/* source', () => {
        renderFrom('/2024/spells?index=fireball');

        expect(mockRuleVersionState.setRuleVersion).toHaveBeenCalledWith('2024');
        expect(screen.getByTestId('location-path')).toHaveTextContent('/spells');
    });

    it('preserves the query and switches the version on same-page /2024 normalization redirects', () => {
        renderFrom('/2024/backgrounds?index=charlatan');

        expect(screen.getByTestId('location-path')).toHaveTextContent('/2024/rules/backgrounds');
        expect(screen.getByTestId('location-search')).toHaveTextContent('?index=charlatan');
        expect(mockRuleVersionState.setRuleVersion).toHaveBeenCalledWith('2024');
    });

    it('replaces the history entry instead of pushing a new one', () => {
        renderFrom('/2024/spells?index=fireball');

        expect(screen.getByTestId('navigation-type')).toHaveTextContent('REPLACE');
    });

    it('never touches the version on the non-legacy root redirect', () => {
        renderFrom('/');

        expect(mockRuleVersionState.setRuleVersion).not.toHaveBeenCalled();
        expect(screen.getByTestId('location-path')).toHaveTextContent('/spells');
        expect(screen.getByTestId('location-search')).toHaveTextContent('');
    });
});