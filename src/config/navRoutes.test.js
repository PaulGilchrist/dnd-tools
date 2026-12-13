// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import navRoutes from './navRoutes';

describe('navRoutes config', () => {
    it('pinning the route map (ordered type:key pairs — the nav is the UX)', () => {
        expect(navRoutes.map(route => `${route.type}:${route.key}`)).toEqual([
            'link:equipment',
            'link:locations',
            'link:magic-items',
            'dropdown:monsters',
            'dropdown:rules',
            'link:spells',
        ]);
    });

    it('validates the route contract: links need key/label/path, dropdowns need key/label/items', () => {
        navRoutes.forEach(route => {
            expect(route.key).toBeDefined();
            expect(route.label).toBeDefined();

            if (route.type === 'link') {
                expect(typeof route.path).toBe('string');
            } else if (route.type === 'dropdown') {
                expect(Array.isArray(route.items)).toBe(true);
                route.items.forEach(item => {
                    expect(item.label).toBeDefined();
                    expect(typeof item.path).toBe('string');
                });
            } else {
                throw new Error(`Unexpected route type: ${route.type}`);
            }
        });
    });

    // The three 2024-only lanes point at the CANONICAL /2024/rules/* routes
    // (nav-routes-canonical-paths improvement, 2026-12-11): a nav click lands
    // directly on the lane — the legacy /2024/<lane> LegacyRedirect routes in
    // App.jsx remain for direct entry only (locked by LegacyRedirect.test.jsx).
    it('points the 2024-only lanes at their canonical /2024/rules paths', () => {
        const rulesDropdown = navRoutes.find(route => route.key === 'rules');
        const expected = {
            'Backgrounds': '/2024/rules/backgrounds',
            'Maneuvers': '/2024/rules/maneuvers',
            'Weapon Mastery': '/2024/rules/weapon-mastery',
        };
        Object.entries(expected).forEach(([label, canonicalPath]) => {
            const item = rulesDropdown.items.find(i => i.label === label);
            expect(item, label).toBeDefined();
            expect(item.path, label).toBe(canonicalPath);
        });
    });

    // Was an allowlist of two hard-coded labels, which broke every time a 2024-only page was
    // added. Assert the invariant instead: the gate and the path must agree, in both directions.
    it('requiredVersion gate and /2024/ path prefix agree in both directions', () => {
        const items = navRoutes.flatMap(route => (
            route.type === 'dropdown' && route.items ? route.items : [route]
        ));

        items.forEach(item => {
            if (item.requiredVersion === '2024') {
                expect(item.path, item.label).toMatch(/^\/2024\//);
            } else {
                expect(item.path, item.label).not.toMatch(/^\/2024\//);
            }
        });
    });

    it('gates exactly the three 2024-only pages', () => {
        const gated = navRoutes
            .flatMap(route => (route.type === 'dropdown' && route.items ? route.items : [route]))
            .filter(item => item.requiredVersion === '2024')
            .map(item => item.label)
            .sort();
        expect(gated).toEqual(['Backgrounds', 'Maneuvers', 'Weapon Mastery']);
    });
});