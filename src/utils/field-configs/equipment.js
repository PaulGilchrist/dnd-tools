/**
 * Field registry for public/data/equipment.json.
 *
 * Renderers (src/components/equipment-items/):
 *   EquipmentItem             → index, name, equipment_category, cost, weight
 *   EquipmentCategoryDetails  → one block per `equipment_category`, dispatched by CategoryDetails
 *   EquipmentItems            → rules (rule-version filtering), properties, weapon_range
 *
 * The blocks are grouped by the `equipment_category` value that selects them, because that is how
 * the component decides what to draw.
 */

const HEADER_FIELDS = ['index', 'name', 'equipment_category', 'cost', 'cost.quantity', 'cost.unit', 'weight']
    .map((field) => ({ path: field, component: 'EquipmentItem' }));

const ADVENTURING_GEAR_FIELDS = [
    'gear_category',
    'contents',
    'contents.item',
    'contents.quantity',
    // Ammunition: Arrow 20, Blowgun needle 50, Crossbow bolt 20, Sling bullet 20.
    'quantity',
].map((field) => ({ path: field, component: 'EquipmentCategoryDetails' }));

const ARMOR_FIELDS = [
    'armor_category',
    'armor_class',
    'armor_class.base',
    'armor_class.dex_bonus',
    'armor_class.max_bonus',
    'str_minimum',
    'stealth_disadvantage',
].map((field) => ({ path: field, component: 'EquipmentCategoryDetails' }));

// `armor_class` is an object on the 13 armour items and a bare number on the 7 vehicles, so it is
// declared once here and covered by the vehicle block too.
const VEHICLE_FIELDS = [
    'vehicle_category',
    'speed',
    'speed.quantity',
    'speed.unit',
    'dimensions',
    'dimensions.category',
    'dimensions.length',
    'dimensions.length.quantity',
    'dimensions.length.unit',
    'dimensions.width',
    'dimensions.width.quantity',
    'dimensions.width.unit',
    'capacity',
    'hit_points',
    'crew',
    'passengers',
    'cargo',
    'cargo.quantity',
    'cargo.unit',
    'actions',
    'actions.name',
    'actions.description',
    // The same concept under two keys — flagged upstream, both read until it is consolidated.
    'damage_threshold',
    'damage-threshold',
].map((field) => ({ path: field, component: 'EquipmentCategoryDetails' }));

const PROPERTY_FIELDS = [
    'construction_time',
    'construction_time.quantity',
    'construction_time.unit',
    'maintenance_cost',
    'maintenance_cost.quantity',
    'maintenance_cost.unit',
    'maintenance_cost.interval',
    'skilled_hirelings',
    'untrained_hirelings',
].map((field) => ({ path: field, component: 'EquipmentCategoryDetails' }));

const TOOL_FIELDS = [
    'tool_category',
    'ability',
    'utilize',
    'craft',
].map((field) => ({ path: field, component: 'EquipmentCategoryDetails' }));

const WEAPON_FIELDS = [
    'weapon_category',
    'weapon_range',
    'range',
    'range.normal',
    'range.long',
    'damage',
    'damage.damage_dice',
    'damage.damage_type',
    'two_handed_damage',
    'two_handed_damage.damage_dice',
    'two_handed_damage.damage_type',
    'throw_range',
    'throw_range.normal',
    'throw_range.long',
    'properties',
    'mastery',
].map((field) => ({ path: field, component: 'EquipmentCategoryDetails' }));

const SHARED_FIELDS = ['description', 'special']
    .map((field) => ({ path: field, component: 'EquipmentCategoryDetails' }));

export const equipmentFields = [
    ...HEADER_FIELDS,
    ...ADVENTURING_GEAR_FIELDS,
    ...ARMOR_FIELDS,
    ...VEHICLE_FIELDS,
    ...PROPERTY_FIELDS,
    ...TOOL_FIELDS,
    ...WEAPON_FIELDS,
    ...SHARED_FIELDS,

    // Not displayed, but it decides which cards exist: `filterByRuleVersion` hides a
    // version-locked item unless the active rule version matches.
    { path: 'rules', component: 'EquipmentItems' },

    {
        path: 'category_range',
        exclude: 'Derivable: it equals `weapon_category + " " + weapon_range` on 37 of 37 weapons '
            + '(zero mismatches) and both of those are already rendered. A third line would repeat '
            + 'the same fact. Flagged upstream as redundant.',
    },
    {
        path: 'variants',
        exclude: 'Present on exactly one item (Flute) and always the empty string — an upstream '
            + 'placeholder carrying no data.',
    },
];