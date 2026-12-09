function WeaponPropertyDescription({ category, property, getWeaponPropertyDescription }) {
    if (category !== 'Weapon' || property === 'All') {
        return null;
    }

    // Compute during render so changing the filter updates the description
    // immediately (a mount-only useState initializer froze it at the empty
    // default until the next page load).
    const description = getWeaponPropertyDescription(property);

    return (
        <div className="equipmentItems-weapon-property-description">
            <b>Weapon Property - {property}</b><br />
            {description}
        </div>
    );
}

export default WeaponPropertyDescription;