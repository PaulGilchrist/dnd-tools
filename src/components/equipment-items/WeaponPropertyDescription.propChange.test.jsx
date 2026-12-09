import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import WeaponPropertyDescription from './WeaponPropertyDescription';

// Regression: the description used to be captured in a mount-only
// useState initializer, so changing the Category/Property filters after
// mount re-rendered the header but kept the stale (empty) description
// until the page was reloaded. See
// .opencode/plans/resolved/bug-weapon-property-description-stale.md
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

    it('shows the description immediately when the filter changes from defaults to Weapon + property', () => {
        // Mount with the app's default filter state (Category=All, Property=All)
        const { rerender } = render(element('All', 'All'));
        expect(screen.queryByText(/Weapon Property/)).not.toBeInTheDocument();

        // User picks Category=Weapon (Property still All), then Property=Finesse
        rerender(element('Weapon', 'All'));
        expect(screen.queryByText(/Weapon Property/)).not.toBeInTheDocument();

        rerender(element('Weapon', 'Finesse'));
        // Header AND description must render without a page reload
        expect(screen.getByText(/Weapon Property - Finesse/)).toBeInTheDocument();
        expect(screen.getByText(/Description for Finesse/)).toBeInTheDocument();
    });

    it('updates the description when the selected property changes', () => {
        const { rerender } = render(element('Weapon', 'Finesse'));
        expect(screen.getByText(/Description for Finesse/)).toBeInTheDocument();

        rerender(element('Weapon', 'Heavy'));
        expect(screen.getByText(/Weapon Property - Heavy/)).toBeInTheDocument();
        expect(screen.getByText(/Description for Heavy/)).toBeInTheDocument();
        expect(screen.queryByText(/Description for Finesse/)).not.toBeInTheDocument();
    });

    it('hides the panel again when the property filter is reset to All', () => {
        const { rerender } = render(element('Weapon', 'Finesse'));
        expect(screen.getByText(/Description for Finesse/)).toBeInTheDocument();

        rerender(element('Weapon', 'All'));
        expect(screen.queryByText(/Weapon Property/)).not.toBeInTheDocument();
    });

    it('hides the panel again when the category changes away from Weapon', () => {
        const { rerender } = render(element('Weapon', 'Finesse'));
        expect(screen.getByText(/Description for Finesse/)).toBeInTheDocument();

        rerender(element('Armor', 'Finesse'));
        expect(screen.queryByText(/Weapon Property/)).not.toBeInTheDocument();
    });
});