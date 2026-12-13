/**
 * The category-specific detail blocks on an equipment card.
 *
 * Split out of EquipmentItem.jsx once plan 07 added the missing fields — the two together blew past
 * the 300-line limit. Each block renders one `equipment_category`; `CategoryDetails` dispatches.
 */

/**
 * `damage.damage_type` is a plain string on all 36 weapons ("Slashing"), and
 * `two_handed_damage.damage_type` likewise on all 6. The old code read `.damage_type?.name`, so
 * every weapon card printed "Damage: 1d8" with the type missing.
 */
function damageTypeName(damageType) {
    if (!damageType) return '';
    return typeof damageType === 'string' ? damageType : damageType.name;
}

/**
 * The miles-per-day figure is only meaningful for a speed in mph. Nine of the sixteen speeds are in
 * ft/round (every mount), and multiplying one of those by 24 produced "50 ft/round (1200 miles per
 * day)" for a Camel.
 */
function milesPerDay(speed) {
    if (!speed || speed.unit !== 'mph') return null;
    return speed.quantity * 24;
}

// Sub-components for category-specific rendering
function AdventuringGearDetails({ equipmentItem, getContents }) {
    return (
        <div>
            <b>Category:</b>&nbsp;{equipmentItem.gear_category}<br />
            {equipmentItem.contents && equipmentItem.contents.length > 0 && (
                <div>
                    <b>Contents:</b>&nbsp;{getContents()}<br />
                </div>
            )}
            {equipmentItem.quantity !== undefined && equipmentItem.quantity !== null && (
                <div>
                    <b>Quantity:</b>&nbsp;{equipmentItem.quantity}<br />
                </div>
            )}
        </div>
    );
}

function ArmorDetails({ equipmentItem }) {
    return (
        <div>
            <b>Category:</b>&nbsp;{equipmentItem.armor_category}<br />
            <b>Armor Class:</b>&nbsp;{equipmentItem.armor_class?.base}
            {equipmentItem.armor_class?.dex_bonus === true && (
                <span>&nbsp;+ DEX bonus</span>
            )}
            {equipmentItem.armor_class?.max_bonus !== null && equipmentItem.armor_class?.max_bonus !== undefined && (
                <span>&nbsp;(max {equipmentItem.armor_class.max_bonus})</span>
            )}<br />
            {equipmentItem.str_minimum > 0 && (
                <div>
                    <b>Strength Min:</b>&nbsp;{equipmentItem.str_minimum}<br />
                </div>
            )}
            {equipmentItem.stealth_disadvantage === true && (
                <div>
                    <b>Disadvantages:</b>&nbsp;Stealth<br />
                </div>
            )}
        </div>
    );
}

function VehicleDetails({ equipmentItem }) {
    const dailyMiles = milesPerDay(equipmentItem.speed);
    // `damage_threshold` (underscore, 5 ships) and `damage-threshold` (hyphen, 2 boats) are the same
    // concept under two keys. The old code read only the hyphenated one, so Galley / Keelboat /
    // Longship / Sailing ship / Warship showed no threshold at all — and `&&` hid the legitimate
    // `0` on Airship and Rowboat.
    const damageThreshold = equipmentItem.damage_threshold ?? equipmentItem['damage-threshold'];

    return (
        <div>
            <b>Category:</b>&nbsp;{equipmentItem.vehicle_category}<br />
            {equipmentItem.speed && (
                <div>
                    <b>Speed:</b>&nbsp;{equipmentItem.speed.quantity} {equipmentItem.speed.unit}
                    {dailyMiles !== null && <> ({dailyMiles} miles per day)</>}<br />
                </div>
            )}
            {equipmentItem.dimensions && (
                <div>
                    <b>Dimensions:</b>&nbsp;{equipmentItem.dimensions.category},&nbsp;
                    {equipmentItem.dimensions.length?.quantity} {equipmentItem.dimensions.length?.unit} long
                    {' × '}{equipmentItem.dimensions.width?.quantity} {equipmentItem.dimensions.width?.unit} wide<br />
                </div>
            )}
            {equipmentItem.capacity && (
                <div>
                    <b>Capacity:</b>&nbsp;{equipmentItem.capacity}<br />
                </div>
            )}
            {equipmentItem.armor_class && (
                <div>
                    <b>Armor Class:</b>&nbsp;{equipmentItem.armor_class}<br />
                </div>
            )}
            {equipmentItem.hit_points && (
                <div>
                    <b>Hit Points:</b>&nbsp;{equipmentItem.hit_points}<br />
                </div>
            )}
            {damageThreshold !== undefined && damageThreshold !== null && (
                <div>
                    <b>Damage Threshold:</b>&nbsp;{damageThreshold}<br />
                </div>
            )}
            {equipmentItem.crew && (
                <div>
                    <b>Crew:</b>&nbsp;{equipmentItem.crew}<br />
                </div>
            )}
            {equipmentItem.passengers && (
                <div>
                    <b>Passengers:</b>&nbsp;{equipmentItem.passengers}<br />
                </div>
            )}
            {equipmentItem.cargo && (
                <div>
                    <b>Cargo:</b>&nbsp;{equipmentItem.cargo.quantity}&nbsp;{equipmentItem.cargo.unit}<br />
                </div>
            )}
            {Array.isArray(equipmentItem.actions) && equipmentItem.actions.length > 0 && (
                <div>
                    <b>Actions:</b>
                    {equipmentItem.actions.map((action) => (
                        <div key={action.name}>
                            <i>{action.name}:</i>&nbsp;{action.description}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

function PropertyDetails({ equipmentItem }) {
    return (
        <div>
            {equipmentItem.construction_time && (
                <div>
                    <b>Construction Time:</b>&nbsp;{equipmentItem.construction_time.quantity} {equipmentItem.construction_time.unit}<br />
                </div>
            )}
            {equipmentItem.maintenance_cost && (
                <div>
                    <b>Maintenance Cost:</b>&nbsp;{equipmentItem.maintenance_cost.quantity} {equipmentItem.maintenance_cost.unit} {equipmentItem.maintenance_cost.interval}<br />
                </div>
            )}
            <b>Skilled Hirelings:</b>&nbsp;{equipmentItem.skilled_hirelings}<br />
            <b>Unskilled Hirelings:</b>&nbsp;{equipmentItem.untrained_hirelings}<br />
        </div>
    );
}

function ToolsDetails({ equipmentItem, ruleVersion }) {
    return (
        <div>
            <b>Category:</b>&nbsp;{equipmentItem.tool_category}<br />
            {ruleVersion === '2024' && equipmentItem.ability && (
                <div>
                    <b>Ability:</b>&nbsp;{equipmentItem.ability}<br />
                </div>
            )}
            {ruleVersion === '2024' && equipmentItem.utilize && (
                <div>
                    <b>Utilize:</b>&nbsp;{equipmentItem.utilize}<br />
                </div>
            )}
            {ruleVersion === '2024' && equipmentItem.craft && (
                <div>
                    <b>Craft:</b>&nbsp;{equipmentItem.craft}<br />
                </div>
            )}
        </div>
    );
}

function WeaponDetails({ equipmentItem, weaponRange, getProperties, ruleVersion }) {
    return (
        <div>
            <b>Category:</b>&nbsp;{equipmentItem.weapon_category}<br />
            {weaponRange === 'melee' && (
                <div>
                    <b>Range:</b>&nbsp;Melee<br />
                </div>
            )}
            {weaponRange === 'ranged' && (
                <div>
                    <b>Range:</b>&nbsp;normal {equipmentItem.range?.normal} feet, long {equipmentItem.range?.long} feet<br />
                </div>
            )}
            <b>Damage:</b>&nbsp;{equipmentItem.damage?.damage_dice} {damageTypeName(equipmentItem.damage?.damage_type)}<br />
            {equipmentItem.two_handed_damage && (
                <div>
                    <b>Two Handed Damage:</b>&nbsp;{equipmentItem.two_handed_damage.damage_dice} {damageTypeName(equipmentItem.two_handed_damage.damage_type)}<br />
                </div>
            )}
            {equipmentItem.throw_range && (
                <div>
                    <b>Throw Range:</b>&nbsp;normal {equipmentItem.throw_range.normal} feet, long {equipmentItem.throw_range.long} feet<br />
                </div>
            )}
            {equipmentItem.properties && equipmentItem.properties.length > 0 && (
                <div>
                    <b>Properties:</b>&nbsp;{getProperties()}<br />
                </div>
            )}
            {ruleVersion === '2024' && equipmentItem.mastery && equipmentItem.mastery.length > 0 && (
                <div>
                    <b>Weapon Mastery:</b>&nbsp;{equipmentItem.mastery}<br />
                </div>
            )}
        </div>
    );
}

function ItemDescription({ equipmentItem }) {
    if (!equipmentItem.description?.length) return null;
    return (
        <div>
            <hr />
            <h5>Description</h5>
            {equipmentItem.description.map((desc) => (
                <span key={desc}>
                    {desc}<br /><br />
                </span>
            ))}
        </div>
    );
}

function ItemSpecial({ equipmentItem }) {
    if (!equipmentItem.special?.length) return null;
    return (
        <div>
            <hr />
            <h5>Special</h5>
            {equipmentItem.special.map((spec) => (
                <span key={spec}>
                    {spec}<br /><br />
                </span>
            ))}
        </div>
    );
}

// Category renderer
function CategoryDetails({ equipmentItem, weaponRange, ruleVersion }) {
    const getContents = () => {
        if (!equipmentItem.contents || equipmentItem.contents.length === 0) return '';
        // `contents[].item` is a plain string on all 7 packs. Reading `.item.name` off a string
        // printed "1 undefined, 1 undefined, …" on every pack card.
        return equipmentItem.contents
            .map((content) => `${content.quantity} ${typeof content.item === 'string'
                ? content.item
                : content.item?.name}`)
            .join(', ');
    };

    const getPropertiesHelper = () => {
        if (!equipmentItem.properties || equipmentItem.properties.length === 0) return '';
        return equipmentItem.properties.join(', ');
    };

    switch (equipmentItem.equipment_category) {
        case 'Adventuring Gear':
            return <AdventuringGearDetails equipmentItem={equipmentItem} getContents={getContents} />;
        case 'Armor':
            return <ArmorDetails equipmentItem={equipmentItem} />;
        case 'Mounts and Vehicles':
            return <VehicleDetails equipmentItem={equipmentItem} />;
        case 'Property':
            return <PropertyDetails equipmentItem={equipmentItem} />;
        case 'Tools':
            return <ToolsDetails equipmentItem={equipmentItem} ruleVersion={ruleVersion} />;
        case 'Weapon':
            return <WeaponDetails equipmentItem={equipmentItem} weaponRange={weaponRange} getProperties={getPropertiesHelper} ruleVersion={ruleVersion} />;
        default:
            return null;
    }
}


export default CategoryDetails;
export { CategoryDetails, ItemDescription, ItemSpecial };
