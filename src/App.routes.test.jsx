// @maintained-by-ai 2026-12-13
/**
 * Bare-key route redirects (run-63 QA backlog: "Bare parent/key paths fall
 * through to NotFound"). `/monsters` (the Monsters dropdown's parent — its
 * children live at /monsters/search and /monsters/lore) and `/equipment`
 * (the nav key for the /equipment-items lane) used to render the NotFound
 * catch-all on a cold load. The fix adds two LegacyRedirect route entries in
 * src/App.jsx alongside the legacy /2024/* redirects.
 *
 * This suite renders the REAL App route table (BrowserRouter + the real
 * LegacyRedirect/NotFound) instead of a MemoryRouter subset, so the lock
 * covers App.jsx itself — a moved, removed, or retargeted route fails here,
 * not just a mirrored copy of the table. The two redirect TARGET lanes fetch
 * datasets on mount, so they are mocked to inert testid markers; every other
 * lane stays lazy and never mounts in this suite.
 *
 * Contracts locked (mirroring the improvement's acceptance criteria):
 * - bare keys redirect to the canonical lanes with the query string
 *   preserved (LegacyRedirect's `<Navigate to={{pathname, search}} replace>`
 *   contract — the REPLACE navigation type itself is locked in
 *   LegacyRedirect.test.jsx; here the history-length invariance proves the
 *   redirect rewrites the bare-path entry instead of pushing a hop);
 * - version-agnostic: neither redirect writes ruleVersion (LegacyRedirect
 *   only auto-switches for /2024/* sources — bare keys never match);
 * - no over-redirect: unknown paths (incl. /monsters/<bogus>) still render
 *   the NotFound catch-all, and the canonical child paths mount directly.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from './App';
import { ThemeProvider } from './context/ThemeContext';
import { getBaseUrl } from './data/dataService';
import { LOCAL_STORAGE_KEYS } from './utils/localStorage';

// Redirect targets: mock the data-fetching lanes to inert markers.
vi.mock('./components/monsters/MonsterSearch', () => ({
    default: () => <div data-testid="monster-search-lane" />,
}));
vi.mock('./components/equipment-items/EquipmentItems', () => ({
    default: () => <div data-testid="equipment-items-lane" />,
}));

// Mirror App's own basename derivation so probe URLs stay correct whether
// the base is '/' (vitest.config.js takes precedence over vite.config.js
// under Vitest) or '/dnd-tools/'.
const base = (getBaseUrl() || '/').replace(/\/$/, '');

const renderAppAt = (path) => {
    window.history.replaceState(null, '', `${base}${path}`);
    render(
        <ThemeProvider>
            <App />
        </ThemeProvider>
    );
};

const currentUrl = () => `${window.location.pathname}${window.location.search}`;

describe('App bare-key redirects', () => {
    it('redirects the bare /monsters dropdown parent to the monsters search lane', async () => {
        const lengthBefore = window.history.length;

        renderAppAt('/monsters');

        expect(await screen.findByTestId('monster-search-lane')).toBeInTheDocument();
        expect(currentUrl()).toBe(`${base}/monsters/search`);
        expect(screen.queryByText('Page not found')).not.toBeInTheDocument();
        // REPLACE semantics (LegacyRedirect contract): Back after the
        // redirect cannot land back on the bare path — no push happened.
        expect(window.history.length).toBe(lengthBefore);
    });

    it('redirects the bare /equipment nav key to the equipment-items lane', async () => {
        const lengthBefore = window.history.length;

        renderAppAt('/equipment');

        expect(await screen.findByTestId('equipment-items-lane')).toBeInTheDocument();
        expect(currentUrl()).toBe(`${base}/equipment-items`);
        expect(screen.queryByText('Page not found')).not.toBeInTheDocument();
        expect(window.history.length).toBe(lengthBefore);
    });

    it('preserves the query string through the /monsters redirect', async () => {
        renderAppAt('/monsters?name=goblin');

        expect(await screen.findByTestId('monster-search-lane')).toBeInTheDocument();
        expect(currentUrl()).toBe(`${base}/monsters/search?name=goblin`);
    });

    it('preserves the query string through the /equipment redirect', async () => {
        renderAppAt('/equipment?index=bagpipes');

        expect(await screen.findByTestId('equipment-items-lane')).toBeInTheDocument();
        expect(currentUrl()).toBe(`${base}/equipment-items?index=bagpipes`);
    });

    it.each([
        ['/monsters', 'monster-search-lane'],
        ['/equipment', 'equipment-items-lane'],
    ])('cold-loading %s never writes ruleVersion (version-agnostic like the root redirect)', async (path, testId) => {
        localStorage.removeItem(LOCAL_STORAGE_KEYS.RULE_VERSION);

        renderAppAt(path);

        expect(await screen.findByTestId(testId)).toBeInTheDocument();
        expect(localStorage.getItem(LOCAL_STORAGE_KEYS.RULE_VERSION)).toBeNull();
    });

    it.each(['/monsters/bogus', '/nonsense'])(
        'unknown path %s still renders the NotFound catch-all (no over-redirect)',
        async (path) => {
            renderAppAt(path);

            expect(await screen.findByText('Page not found')).toBeInTheDocument();
            expect(window.location.pathname).toBe(`${base}${path}`);
        }
    );

    it('mounts the canonical /monsters/search child directly, without a redirect hop', async () => {
        renderAppAt('/monsters/search?name=goblin');

        expect(await screen.findByTestId('monster-search-lane')).toBeInTheDocument();
        expect(currentUrl()).toBe(`${base}/monsters/search?name=goblin`);
        expect(screen.queryByText('Page not found')).not.toBeInTheDocument();
    });
});