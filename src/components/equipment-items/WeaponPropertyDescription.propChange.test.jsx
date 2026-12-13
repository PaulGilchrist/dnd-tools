// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import WeaponPropertyDescription from './WeaponPropertyDescription';

// Regression: the description used to be captured in a mount-only
// useState initializer, so changing the Category/Property filters after
// mount re-rendered the header but kept the stale (empty) description
// until the page was reloaded. See
// .opencode/plans/resolved/bug-weapon-property-description-stale.md
// Mount-time rendering and guard logic are covered in
// WeaponPropertyDescription.test.jsx; this file covers prop changes
// AFTER mount — the component stays mounted across filter changes.
describe('WeaponPropertyDescription prop changes after mount', () => {
    const getWeaponPropertyDescription = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
        getWeaponPropertyDescription.mockImplementation((name) => `Description for ${name}.`);
    });

    // Fresh element per render/rerender — rerender(sameElement) is a silent
    // no-op (React bails out on identical element references).
    const element = (category, property) => (
        <WeaponPropertyDescription
            category={category}
            property={property}
            getWeaponPropertyDescription={getWeaponPropertyDescription}
        />
    );

    it('shows the description immediately on filter change and keeps it in sync as the property changes', () => {
        // Mount with the app's default filter state (Category=All, Property=All)
        const { rerender } = render(element('All', 'All'));
        expect(screen.queryByText(/Weapon Property/)).not.toBeInTheDocument();

        // User picks Category=Weapon (Property still All) — still not qualified
        rerender(element('Weapon', 'All'));
        expect(screen.queryByText(/Weapon Property/)).not.toBeInTheDocument();

        // User picks Property=Finesse: header AND description must render
        // without a page reload (pre-fix: description stayed empty)
        rerender(element('Weapon', 'Finesse'));
        expect(screen.getByText(/Weapon Property - Finesse/)).toBeInTheDocument();
        expect(screen.getByText(/Description for Finesse/)).toBeInTheDocument();

        // Switching property swaps the description; the stale one must go
        rerender(element('Weapon', 'Heavy'));
        expect(screen.getByText(/Weapon Property - Heavy/)).toBeInTheDocument();
        expect(screen.getByText(/Description for Heavy/)).toBeInTheDocument();
        expect(screen.queryByText(/Description for Finesse/)).not.toBeInTheDocument();
    });

    it.each([
        ['the property filter is reset to All', 'Weapon', 'All'],
        ['the category changes away from Weapon', 'Armor', 'Finesse'],
    ])('hides the panel again when %s', (_label, category, property) => {
        const { rerender } = render(element('Weapon', 'Finesse'));
        expect(screen.getByText(/Description for Finesse/)).toBeInTheDocument();

        rerender(element(category, property));
        expect(screen.queryByText(/Weapon Property/)).not.toBeInTheDocument();
    });
});
