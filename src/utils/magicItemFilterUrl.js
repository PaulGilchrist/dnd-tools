import { createLaneFilterUrl } from './laneFilterUrl';
import { BOOKMARKED_PARAM_VALUES } from './bookmarkedFilter';
import {
    MAGIC_ITEM_RARITY_OPTIONS,
    MAGIC_ITEM_TYPE_OPTIONS,
    MAGIC_ITEM_ATTUNEMENT_OPTIONS
} from './magicItemFilterOptions';

// The magic-items lane's filter-URL handler (share-link parity, 2026-12-12
// run 51 backlog): the shared magicItemsFilter key set + vocabularies, built
// by the generic laneFilterUrl factory. Consumers: MagicItems (URL-first
// load), the share row + Reset/Reveal strip. Rarity's vocabulary carries the
// select's lowercase VALUES (the predicate is case-insensitive, but the
// controlled <select> can only represent the option values — clamping to the
// values keeps URL/UI/storage in agreement). Key order mirrors the filter
// form (name first, bookmarked last — the spells filterUrl.js share-URL
// shape).
export const MAGIC_ITEM_FILTER_PARAM_KEYS = [
    'name',
    'rarity',
    'type',
    'attunement',
    'bookmarked'
];

const { filterToParams, hasFilterParams, paramsToFilter, stripFilterParams, resetUrlParams } = createLaneFilterUrl({
    keys: MAGIC_ITEM_FILTER_PARAM_KEYS,
    enumOptions: {
        rarity: MAGIC_ITEM_RARITY_OPTIONS.map((option) => option.value),
        type: MAGIC_ITEM_TYPE_OPTIONS,
        attunement: MAGIC_ITEM_ATTUNEMENT_OPTIONS,
        // The legacy 'Bookmarked' literal passes through — the lane's load
        // path (MagicItems.jsx) owns normalizing it to 'true'.
        bookmarked: BOOKMARKED_PARAM_VALUES
    }
});

export { filterToParams, hasFilterParams, paramsToFilter, stripFilterParams, resetUrlParams };