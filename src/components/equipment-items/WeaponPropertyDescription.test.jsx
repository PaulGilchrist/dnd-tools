// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import WeaponPropertyDescription from './WeaponPropertyDescription';

// Mount-time rendering and guard logic. Prop changes AFTER mount (stale
// description regression) are covered in WeaponPropertyDescription.propChange.test.jsx.
describe('WeaponPropertyDescription', () => {
    const getWeaponPropertyDescription = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders the header and description returned by the getter for the property', () => {
        getWeaponPropertyDescription.mockReturnValue('Use DEX instead of STR.');
        render(
            <WeaponPropertyDescription
                category="Weapon"
                property="Finesse"
                getWeaponPropertyDescription={getWeaponPropertyDescription}
            />,
        );
        expect(getWeaponPropertyDescription).toHaveBeenCalledWith('Finesse');
        expect(screen.getByText(/Weapon Property - Finesse/)).toBeInTheDocument();
        expect(screen.getByText(/Use DEX instead of STR/)).toBeInTheDocument();
    });

    it.each([
        ['the property is All', 'Weapon', 'All'],
        ['the category is not Weapon', 'Armor', 'Finesse'],
    ])('renders nothing and does not call the getter when %s', (_label, category, property) => {
        render(
            <WeaponPropertyDescription
                category={category}
                property={property}
                getWeaponPropertyDescription={getWeaponPropertyDescription}
            />,
        );
        expect(screen.queryByText(/Weapon Property/)).not.toBeInTheDocument();
        expect(getWeaponPropertyDescription).not.toHaveBeenCalled();
    });
});