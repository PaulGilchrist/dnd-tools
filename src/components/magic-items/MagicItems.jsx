import { useState, useMemo, useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMagicItems } from '../../data/dataServiceHooks';
import { scrollIntoView } from '../../data/utils';
import { useHiddenDeepLinkTarget } from '../../hooks/useHiddenDeepLinkTarget';
import { useUrlFilterReapply } from '../../hooks/useUrlFilterReapply';
import { LOCAL_STORAGE_KEYS, getLocalStorageItem, getLocalStorageList, setLocalStorageItem, sanitizeFilter } from '../../utils/localStorage';
import { matchesBookmarkedFilter, normalizeBookmarkedFilterValue } from '../../utils/bookmarkedFilter';
import { filterToParams, hasFilterParams, paramsToFilter, resetUrlParams } from '../../utils/magicItemFilterUrl';
import { cardIndexParams, cardIndexFromParams } from '../../utils/cardIndexParams';
import DeepLinkHiddenNotice from '../common/DeepLinkHiddenNotice';
import EmptyFilterState from '../common/EmptyFilterState';
import FilterShareRow from '../common/FilterShareRow';
import FilterResetControl from '../common/FilterResetControl';
import StateMessage from '../common/StateMessage';
import MagicItemCard from '../common/MagicItemCard';
import MagicItemSections from '../common/MagicItemSections';
import { normalizeMagicItem } from '../adapters/magicItemAdapters';
import MagicItems2024FilterForm from '../2024/magic-items/MagicItems2024FilterForm';

const defaultFilter = {
    bookmarked: 'All',
    attunement: 'All',
    name: '',
    rarity: 'All',
    type: 'All'
};

// Load precedence (share-link parity, 2026-12-12 run 51): URL params, then
// the saved filter, then defaults — shared with the Back/Forward re-apply
// (useUrlFilterReapply, spells parity). Both untrusted paths normalize the
// legacy 'Bookmarked' value to 'true'; paramsToFilter clamps the name.
function loadMagicItemsFilter(filterKey, searchParams) {
    const fromUrl = paramsToFilter(searchParams, defaultFilter);
    if (fromUrl) {
        return { ...fromUrl, bookmarked: normalizeBookmarkedFilterValue(fromUrl.bookmarked) };
    }
    const savedFilter = getLocalStorageItem(filterKey);
    if (savedFilter) {
        try {
            const sanitized = sanitizeFilter(defaultFilter, savedFilter);
            return { ...sanitized, bookmarked: normalizeBookmarkedFilterValue(sanitized.bookmarked) };
        } catch (e) {
            console.error('Error parsing saved filter:', e);
        }
    }
    return { ...defaultFilter };
}

// Canonical-defaults reset (deep-link Reveal + filter-empty Reset button)
// with the URL filter-param strip (spells resetSpellFilters parity); the
// change-save effect persists it.
function resetMagicItemFilters(setFilter, setSearchParams, searchParams) {
    setFilter({ ...defaultFilter });
    resetUrlParams(setSearchParams, searchParams);
}

// Filter predicate — handles both 5e and 2024 item shapes. Module-level
// (filter passed in) like the equipment lane's showEquipmentItem, to keep
// the component function within the eslint max-lines-per-function cap.
function showMagicItem(magicItem, filter) {
    // Attunement filter
    if (filter.attunement !== 'All' && (
        (filter.attunement === 'Required' && !magicItem.requiresAttunement) ||
        (filter.attunement === 'Not Required' && magicItem.requiresAttunement)
    )) {
        return false;
    }

    // Bookmarked filter — shared All / Bookmarked Only / Not Bookmarked
    // semantics (mirrors useMonsterFilter.showMonster; the legacy persisted
    // 'Bookmarked' value keeps its Bookmarked Only meaning)
    if (!matchesBookmarkedFilter(magicItem.bookmarked, filter.bookmarked)) {
        return false;
    }

    // Name filter (case-insensitive)
    if (filter.name !== '' && !magicItem.name.toLowerCase().includes(filter.name.toLowerCase())) {
        return false;
    }

    // Rarity filter (case-insensitive for 2024 compatibility)
    if (filter.rarity !== 'All' && magicItem.rarity) {
        if (magicItem.rarity.toLowerCase() !== filter.rarity.toLowerCase()) {
            return false;
        }
    } else if (filter.rarity !== 'All' && !magicItem.rarity) {
        return false;
    }

    // Type filter (case-insensitive for 2024 compatibility)
    if (filter.type !== 'All' && magicItem.type) {
        if (magicItem.type.toLowerCase() !== filter.type.toLowerCase()) {
            return false;
        }
    } else if (filter.type !== 'All' && !magicItem.type) {
        return false;
    }

    return true;
}

/**
 * Unified MagicItems component that works with both 5e and 2024 rule versions.
 * Uses version-aware data fetching, filter persistence, and bookmarks.
 * Conditionally renders the appropriate filter form and normalizes items
 * based on the active rule version.
 */
function MagicItems() {
    const [searchParams, setSearchParams] = useSearchParams();

    // Fetch the consolidated magic items list
    const { data: magicItemsData, loading: magicItemsLoading, error: magicItemsError, retry: retryMagicItemsData } = useMagicItems();

    // Storage keys
    const filterKey = LOCAL_STORAGE_KEYS.MAGIC_ITEMS_FILTER;
    const bookmarkedKey = LOCAL_STORAGE_KEYS.MAGIC_ITEMS_BOOKMARKED;

    // Filter state: URL params, then the persisted filter, then defaults
    // (loadMagicItemsFilter — share-link parity). The mount-time save below
    // persists whatever loaded.
    const [filter, setFilter] = useState(() => loadMagicItemsFilter(filterKey, searchParams));

    // Save filter to localStorage whenever it changes
    const saveFilterToStorage = useCallback(() => {
        setLocalStorageItem(filterKey, filter);
    }, [filter, filterKey]);

    // Save filter on mount and when it changes
    useEffect(() => {
        saveFilterToStorage();
    }, [saveFilterToStorage]);

    // Back/Forward onto a filter-param URL re-applies it (shared hook — spells parity).
    useUrlFilterReapply({ filterKey, searchParams, setFilter, hasFilterParams, loadFilter: loadMagicItemsFilter, defaults: defaultFilter });

    // Bookmarked indexes state with localStorage persistence
    const [bookmarkedIndexes, setBookmarkedIndexes] = useState(() => getLocalStorageList(bookmarkedKey));

    // Shown card DERIVED from the URL (cardIndexFromParams) — the URL is the
    // source of truth for expansion on Back/Forward (2026-12-12 run-61 backlog).
    const shownCard = cardIndexFromParams(searchParams);

    // Process data: deduplicate, merge bookmarks, handle URL index param
    const processedItems = useMemo(() => {
        if (!magicItemsData || magicItemsData.length === 0) {
            return { items: [], index: null };
        }

        // Deduplicate items by index (keep first occurrence) - needed for 2024 data
        const uniqueItemsMap = new Map();
        magicItemsData.forEach(item => {
            if (!uniqueItemsMap.has(item.index)) {
                uniqueItemsMap.set(item.index, item);
            }
        });
        const uniqueItems = Array.from(uniqueItemsMap.values());

        // Merge bookmarked status into items using state
        const itemsWithBookmarks = uniqueItems.map(item => ({
            ...item,
            bookmarked: bookmarkedIndexes.includes(item.index)
        }));

        // Validate the URL index against the dataset (shared cardIndexFromParams normalization)
        const index = cardIndexFromParams(searchParams);
        let foundIndex = null;
        if (index) {
            const found = itemsWithBookmarks.find(item => item.index === index);
            if (found) {
                foundIndex = index;
            }
        }

        return { items: itemsWithBookmarks, index: foundIndex };
    }, [magicItemsData, bookmarkedIndexes, searchParams]);

    const magicItems = processedItems.items;

    // Expand/collapse card handler — cardIndexParams updater: expand merges ?index= into the existing params, collapse strips only it. The scroll rides the derived shownCard (the URL write drives it).
    const expandCard = useCallback((index, expanded) => {
        if (expanded) {
            requestAnimationFrame(() => scrollIntoView(index));
        }
        setSearchParams((prev) => cardIndexParams(prev, index, expanded));
    }, [setSearchParams]);

    // Deep-link target hidden by the active filter(s): surface a notice with
    // a user-initiated reveal instead of a silent no-op. Filters are never
    // changed on load — only when the user clicks Reveal.
    const hiddenTarget = useHiddenDeepLinkTarget(processedItems.index, magicItems, (item) => showMagicItem(item, filter));

    // Canonical-defaults reset + URL filter-param strip (resetMagicItemFilters
    // — spells parity); the change-save effect persists it.
    const resetFilters = () => resetMagicItemFilters(setFilter, setSearchParams, searchParams);

    const revealHiddenTarget = () => {
        resetFilters();
        requestAnimationFrame(() => scrollIntoView(shownCard));
    };

    // Bookmark change handler with version-aware persistence
    const handleBookmarkChange = useCallback((index, isBookmarked) => {
        if (isBookmarked) {
            const updated = [...bookmarkedIndexes, index];
            setBookmarkedIndexes(updated);
            setLocalStorageItem(bookmarkedKey, updated);
        } else {
            const updated = bookmarkedIndexes.filter(i => i !== index);
            setBookmarkedIndexes(updated);
            setLocalStorageItem(bookmarkedKey, updated);
        }
    }, [bookmarkedIndexes, bookmarkedKey]);

    // Memoized filtered items
    const filteredItems = useMemo(
        () => magicItems.filter((item) => showMagicItem(item, filter)),
        [magicItems, filter]
    );

    // Scroll to the URL index target when data is available — cold deep links,
    // manual expands, and Back/Forward re-lands share this path (run-61 backlog).
    useEffect(() => {
        if (processedItems.index) {
            requestAnimationFrame(() => scrollIntoView(processedItems.index));
        }
    }, [processedItems.index]);

    // Loading state
    if (magicItemsLoading) {
        return <div className="list"><div>Loading magic items...</div></div>;
    }

    // A failed data fetch is NOT a silent empty list — distinct error state
    // + retry action (bug-data-fetch-failure-silent-empty-state).
    if (magicItemsError) {
        return (
            <div className="list">
                <StateMessage type="error" title="Could not load magic items" message="Check your connection and try again.">
                    <button type="button" className="btn btn-sm btn-outline-primary no-print" onClick={retryMagicItemsData}>
                        Try again
                    </button>
                </StateMessage>
            </div>
        );
    }

    // Normalize using the consolidated (2024-style) data shape
    const normalizeItem = normalizeMagicItem;
    const sectionRenderers = MagicItemSections;

    // Filter form component
    const FilterForm = MagicItems2024FilterForm;

    return (
        <>
            <div className="list"><div className="page-header"><h1 className="card-title">Magic Items</h1></div></div>
            <FilterForm filter={filter} setFilter={setFilter}>
                <FilterResetControl filter={filter} defaults={defaultFilter} hasResults={filteredItems.length > 0} onReset={resetFilters} />
            </FilterForm>

            {/* Share row — the common FilterShareRow (spells parity). */}
            <FilterShareRow filter={filter} toParams={filterToParams} />

            {hiddenTarget && (
                <DeepLinkHiddenNotice targetName={hiddenTarget.name} onReveal={revealHiddenTarget} />
            )}

            <div className="list">
                {/* Genuine zero-match: same empty-state UX as the spells lane.
                    Renders only after the loading/error early returns. Suppressed
                    while the hidden-target notice shows — its Reveal already
                    resets the filters (one reset affordance per screen). */}
                {filteredItems.length === 0 && !hiddenTarget && (
                    <EmptyFilterState subject="magic items" onReset={resetFilters} />
                )}
                {filteredItems.map((magicItem) => {
                    const normalizedItem = normalizeItem(magicItem);
                    return (
                        /* No id here: the inner MagicItemCard carries
                           id={magicItem.index}; duplicating it on the wrapper
                           is invalid HTML (d83b305 pattern). */
                        <div key={magicItem.index} data-item-index={magicItem.index}>
                            <MagicItemCard
                                magicItem={normalizedItem}
                                expand={shownCard === magicItem.index}
                                onExpand={(expanded) => expandCard(magicItem.index, expanded)}
                                onBookmarkChange={handleBookmarkChange}
                                sectionRenderers={sectionRenderers}
                            />
                        </div>
                    );
                })}
            </div>
        </>
    );
}

export default MagicItems;
