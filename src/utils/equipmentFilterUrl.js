import { createLaneFilterUrl } from './laneFilterUrl';
import { BOOKMARKED_PARAM_VALUES } from './bookmarkedFilter';
import {
    EQUIPMENT_CATEGORY_OPTIONS,
    EQUIPMENT_RANGE_OPTIONS,
    EQUIPMENT_PROPERTY_OPTIONS
} from './equipmentFilterOptions';

// The equipment lane's filter-URL handler (share-link parity, 2026-12-12 run
// 51 backlog): the shared equipmentItemsFilter key set + vocabularies, built
// by the generic laneFilterUrl factory. Consumers: EquipmentItems (URL-first
// load), the share row + Reset/Reveal strip. Range/Property only apply to the
// Weapon category in the predicate — a URL carrying them under another
// category is inert, exactly like the form state before the category switch.
// Key order mirrors the filter form (name first, bookmarked last — the
// spells filterUrl.js share-URL shape).
export const EQUIPMENT_FILTER_PARAM_KEYS = [
    'name',
    'category',
    'range',
    'property',
    'bookmarked'
];

const { filterToParams, hasFilterParams, paramsToFilter, stripFilterParams, resetUrlParams } = createLaneFilterUrl({
    keys: EQUIPMENT_FILTER_PARAM_KEYS,
    enumOptions: {
        category: EQUIPMENT_CATEGORY_OPTIONS,
        range: EQUIPMENT_RANGE_OPTIONS,
        property: EQUIPMENT_PROPERTY_OPTIONS,
        // The legacy 'Bookmarked' literal passes through — the lane's load
        // path (EquipmentItems.jsx) owns normalizing it to 'true'.
        bookmarked: BOOKMARKED_PARAM_VALUES
    }
});

export { filterToParams, hasFilterParams, paramsToFilter, stripFilterParams, resetUrlParams };