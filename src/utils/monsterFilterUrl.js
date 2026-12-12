import { createLaneFilterUrl } from './laneFilterUrl';
import { BOOKMARKED_PARAM_VALUES } from './bookmarkedFilter';
import { MONSTER_SIZE_OPTIONS, MONSTER_TYPE_OPTIONS } from './monsterFilterOptions';

// The monster lane's filter-URL handler (share-link parity, 2026-12-12 run
// 51 backlog): the consolidated monsterFilter key set + vocabularies, built
// by the generic laneFilterUrl factory. Consumers: useMonsterFilter (URL-first
// load), MonsterSearch (share row + Reset/Reveal strip). The numeric axes are
// the CR/XP range inputs — an empty param keeps the '' cleared-input sentinel
// showMonster maps to the documented default (0 for mins, 30 for the CR max,
// 155000 for the XP max), garbage reaches sanitizeFilter's Number.isFinite
// repair, and inverted ranges pass through exactly like the form allows them.
// Key order mirrors the filter form (name first, bookmarked last — the
// spells filterUrl.js share-URL shape).
export const MONSTER_FILTER_PARAM_KEYS = [
    'name',
    'size',
    'type',
    'challengeRatingMin',
    'challengeRatingMax',
    'xpMin',
    'xpMax',
    'bookmarked'
];

const { filterToParams, hasFilterParams, paramsToFilter, stripFilterParams, resetUrlParams } = createLaneFilterUrl({
    keys: MONSTER_FILTER_PARAM_KEYS,
    enumOptions: {
        size: MONSTER_SIZE_OPTIONS.map((option) => option.value),
        type: MONSTER_TYPE_OPTIONS.map((option) => option.value),
        // The legacy 'Bookmarked' literal passes through — the lane's load
        // path (useMonsterFilter) owns normalizing it to 'true'.
        bookmarked: BOOKMARKED_PARAM_VALUES
    },
    numericKeys: ['challengeRatingMin', 'challengeRatingMax', 'xpMin', 'xpMax']
});

export { filterToParams, hasFilterParams, paramsToFilter, stripFilterParams, resetUrlParams };