import { describe, it, expect } from 'vitest';
import navRoutes from './navRoutes';

describe('navRoutes config', () => {
    it('exports an array', () => {
        expect(Array.isArray(navRoutes)).toBe(true);
    });

    it('contains items with type field (link or dropdown)', () => {
        navRoutes.forEach(route => {
            expect(route.type).toBeDefined();
            expect(['link', 'dropdown']).toContain(route.type);
        });
    });

    describe('link items', () => {
        const linkItems = navRoutes.filter(route => route.type === 'link');

        it('have key, label, path, and type: link', () => {
            linkItems.forEach(link => {
                expect(link.key).toBeDefined();
                expect(typeof link.key).toBe('string');
                expect(link.label).toBeDefined();
                expect(typeof link.label).toBe('string');
                expect(link.path).toBeDefined();
                expect(typeof link.path).toBe('string');
                expect(link.type).toBe('link');
            });
        });
    });

    describe('dropdown items', () => {
        const dropdownItems = navRoutes.filter(route => route.type === 'dropdown');

        it('have key, label, type: dropdown, and items array', () => {
            dropdownItems.forEach(dropdown => {
                expect(dropdown.key).toBeDefined();
                expect(typeof dropdown.key).toBe('string');
                expect(dropdown.label).toBeDefined();
                expect(typeof dropdown.label).toBe('string');
                expect(dropdown.type).toBe('dropdown');
                expect(Array.isArray(dropdown.items)).toBe(true);
            });
        });

        it('have items where each has label and path', () => {
            dropdownItems.forEach(dropdown => {
                dropdown.items.forEach(item => {
                    expect(item.label).toBeDefined();
                    expect(typeof item.label).toBe('string');
                    expect(item.path).toBeDefined();
                    expect(typeof item.path).toBe('string');
                });
            });
        });
    });

    describe('conditional items with requiredVersion', () => {
        it('Backgrounds item has requiredVersion: 2024', () => {
            const rulesDropdown = navRoutes.find(route => route.key === 'rules');
            const backgroundsItem = rulesDropdown.items.find(item => item.label === 'Backgrounds');
            expect(backgroundsItem).toBeDefined();
            expect(backgroundsItem.requiredVersion).toBe('2024');
        });

        it('Weapon Mastery item has requiredVersion: 2024', () => {
            const rulesDropdown = navRoutes.find(route => route.key === 'rules');
            const weaponMasteryItem = rulesDropdown.items.find(item => item.label === 'Weapon Mastery');
            expect(weaponMasteryItem).toBeDefined();
            expect(weaponMasteryItem.requiredVersion).toBe('2024');
        });

        // The three 2024-only lanes point at the CANONICAL /2024/rules/* routes
        // (nav-routes-canonical-paths improvement, 2026-12-11): a nav click lands
        // directly on the lane — the legacy /2024/<lane> LegacyRedirect routes in
        // App.jsx remain for direct entry only (locked by LegacyRedirect.test.jsx).
        it('the three 2024-only lanes point at the canonical /2024/rules paths', () => {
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
        it('requiredVersion agrees with the path in both directions', () => {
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

        it('gates every 2024-only page', () => {
            const gated = navRoutes
                .flatMap(route => (route.type === 'dropdown' && route.items ? route.items : [route]))
                .filter(item => item.requiredVersion === '2024')
                .map(item => item.label)
                .sort();
            expect(gated).toEqual(['Backgrounds', 'Maneuvers', 'Weapon Mastery']);
        });
    });

    it('has the expected number of routes', () => {
        expect(navRoutes.length).toBe(6);
    });

    it('has specific link routes', () => {
        const linkKeys = navRoutes
            .filter(route => route.type === 'link')
            .map(route => route.key);
        expect(linkKeys).toContain('equipment');
        expect(linkKeys).toContain('locations');
        expect(linkKeys).toContain('magic-items');
        expect(linkKeys).toContain('spells');
    });

    it('has specific dropdown routes', () => {
        const dropdownKeys = navRoutes
            .filter(route => route.type === 'dropdown')
            .map(route => route.key);
        expect(dropdownKeys).toContain('monsters');
        expect(dropdownKeys).toContain('rules');
    });
});
