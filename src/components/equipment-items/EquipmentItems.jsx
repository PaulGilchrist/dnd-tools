import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useEquipment, useWeaponProperties } from '../../data/dataService';
import { scrollIntoView } from '../../data/utils';
import { useRuleVersion } from '../../context/RuleVersionContext';
import { useHiddenDeepLinkTarget } from '../../hooks/useHiddenDeepLinkTarget';
import { LOCAL_STORAGE_KEYS, getLocalStorageItem, getLocalStorageList, setLocalStorageItem, sanitizeFilter, savedFilterNeedsRewrite } from '../../utils/localStorage';
import { matchesBookmarkedFilter, normalizeBookmarkedFilterValue } from '../../utils/bookmarkedFilter';
import DeepLinkHiddenNotice from '../common/DeepLinkHiddenNotice';
import VersionGatedContentNotice from '../common/VersionGatedContentNotice';
import EmptyFilterState from '../common/EmptyFilterState';
import StateMessage from '../common/StateMessage';
import EquipmentItem from './EquipmentItem';
import EquipmentFilterForm from './EquipmentFilterForm';
import WeaponPropertyDescription from './WeaponPropertyDescription';
import EquipmentItemList from './EquipmentItemList';
import './EquipmentItems.css';

const DEFAULT_EQUIPMENT_FILTER = { category: 'All', bookmarked: 'All', name: '', property: 'All', range: 'All' };

// Extracted: Equipment item filtering logic
function showEquipmentItem(equipmentItem, filter) {
    if (!filter) return true;
    // Bookmarked filter — shared All / Bookmarked Only / Not Bookmarked
    // semantics (mirrors useMonsterFilter.showMonster; the legacy persisted
    // 'Bookmarked' value keeps its Bookmarked Only meaning)
    if (!matchesBookmarkedFilter(equipmentItem.bookmarked, filter.bookmarked || 'All')) {
        return false;
    }
    // Category filter
    if ((filter.category || 'All') !== 'All' && equipmentItem.equipment_category !== filter.category) {
        return false;
    }
    // Property filter (for weapons only)
    if (filter.category === 'Weapon' && (filter.property || 'All') !== 'All') {
        const hasProperty = equipmentItem.properties?.some(p => p === filter.property);
        if (!hasProperty) {
            return false;
        }
    }
    // Name filter
    if ((filter.name || '') !== '' && !equipmentItem.name.toLowerCase().includes((filter.name || '').toLowerCase())) {
        return false;
    }
    // Range filter (for weapons only)
    if (filter.category === 'Weapon' && (filter.range || 'All') !== 'All') {
        const weaponRange = equipmentItem.weapon_range?.toLowerCase().replace('meele', 'melee');
        if (weaponRange !== filter.range.toLowerCase()) {
            return false;
        }
    }
    return true;
}

// Extracted: Rule version filtering
function filterByRuleVersion(equipmentItem, ruleVersion) {
    if (!equipmentItem.rules) {
        return true;
    }
    if (equipmentItem.rules === ruleVersion) {
        return true;
    }
    if (equipmentItem.equipment_category === 'Tools') {
        return true;
    }
    return false;
}

function EquipmentItems() {
    const { ruleVersion, setRuleVersion } = useRuleVersion();
    const [filter, setFilter] = useState(() => {
        const savedFilter = getLocalStorageItem(LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER);
        if (savedFilter) {
            const sanitized = sanitizeFilter ? sanitizeFilter(DEFAULT_EQUIPMENT_FILTER, savedFilter) : savedFilter;
            // Normalize the legacy pre-refactor 'Bookmarked' value to 'true'
            // (same Bookmarked Only meaning) so the select and the predicate
            // agree; the mount-time effect below persists the normalized value.
            return { ...sanitized, bookmarked: normalizeBookmarkedFilterValue(sanitized.bookmarked) };
        }
        return { ...DEFAULT_EQUIPMENT_FILTER };
    });
    const [bookmarkedIndexes, setBookmarkedIndexes] = useState(() => getLocalStorageList(LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_BOOKMARKED));
    const [shownCard, setShownCard] = useState('');
    const [searchParams, setSearchParams] = useSearchParams();

    // Fetch data
    const { data: equipmentData, loading: equipmentLoading, error: equipmentError, retry: retryEquipmentData } = useEquipment();
    const { data: weaponPropertiesData, loading: wpLoading } = useWeaponProperties();

    const expandCard = (index, expanded) => {
        if (expanded) {
            setShownCard(index);
            requestAnimationFrame(() => scrollIntoView(index));
        } else {
            setShownCard('');
        }

        // Update URL query params using setSearchParams
        if (expanded) {
            setSearchParams({ index });
        } else {
            setSearchParams({});
        }
    };

    const getWeaponPropertyDescription = (name) => {
        const wp = weaponPropertiesData.find(wp => wp.name === name);
        return wp ? wp.description : '';
    };

    const filterChanged = (newFilter) => {
        setLocalStorageItem(LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER, newFilter);
    };

    // Process URL index when data is available (moved to effect to avoid setState during render)
    useEffect(() => {
        if (equipmentData && equipmentData.length > 0) {
            const index = (searchParams.get('index') || '').replace(/[\s+]/g, '-');
            if (index) {
                const equipmentItem = equipmentData.find(item => item.index === index);
                if (equipmentItem) {
                    // eslint-disable-next-line react-hooks/set-state-in-effect
                    setShownCard(index);
                    requestAnimationFrame(() => scrollIntoView(index));
                }
            } else {
                const savedFilter = getLocalStorageItem(LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER);
                // Persist when nothing is stored, or when the saved value
                // differs from the cleaned in-memory filter (sanitizeFilter
                // repairs, bookmarked normalization, dropped stale keys), so
                // storage converges with the UI on mount like the
                // effect-persist lanes. Compare-before-write: idempotent.
                if (savedFilterNeedsRewrite(savedFilter, filter)) {
                    setLocalStorageItem(LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_FILTER, filter);
                }
            }
        }
    }, [equipmentData, filter, searchParams]);

    const safeEquipmentData = equipmentData || [];

    const processedItems = safeEquipmentData.map(item => ({
        ...item,
        bookmarked: bookmarkedIndexes.includes(item.index)
    }));

    const filteredItems = processedItems
        .filter(item => showEquipmentItem(item, filter))
        .filter(item => filterByRuleVersion(item, ruleVersion));

    const shownCardIndex = (searchParams.get('index') || '').replace(/[\s+]/g, '-');

    // Deep-link target hidden by the active filter(s): surface a notice with
    // a user-initiated reveal instead of a silent no-op. Filters are never
    // changed on load — only when the user clicks Reveal.
    const hiddenTarget = useHiddenDeepLinkTarget(shownCardIndex, processedItems, (item) => showEquipmentItem(item, filter));

    // Deep-link target gated out by the ACTIVE rule version (single shared
    // dataset, `rules` field): version notice wins over the filter-reset
    // notice — revealing filters cannot uncover a version-gated item.
    // Shape matches useVersionGatedDeepLinkTarget: { target, contentVersion }.
    const gatedItem = shownCardIndex
        ? processedItems.find((item) => item.index === shownCardIndex && !filterByRuleVersion(item, ruleVersion)) || null
        : null;
    const versionGatedTarget = gatedItem ? { target: gatedItem, contentVersion: gatedItem.rules } : null;

    // The hidden notice's own condition (the version notice wins over it): while
    // IT shows, EmptyFilterState is suppressed — the notice's Reveal already
    // resets the filters, so a second reset affordance would compete with it.
    const showHiddenTargetNotice = !versionGatedTarget && Boolean(hiddenTarget);

    // Canonical-defaults reset (deep-link Reveal + filter-empty Reset button).
    const resetFilters = () => {
        const nextFilter = { ...DEFAULT_EQUIPMENT_FILTER };
        setFilter(nextFilter);
        // This lane persists filters through onFilterChange (not an effect),
        // so the user-initiated reset must write through explicitly.
        filterChanged(nextFilter);
    };

    const revealHiddenTarget = () => {
        resetFilters();
        requestAnimationFrame(() => scrollIntoView(shownCardIndex));
    };

    const switchToContentVersion = () => {
        setRuleVersion(versionGatedTarget.contentVersion);
        requestAnimationFrame(() => scrollIntoView(shownCardIndex));
    };

    if (equipmentLoading || wpLoading) {
        return <div className="list"><div>Loading equipment...</div></div>;
    }

    // A failed data fetch is NOT a filter-empty result — distinct error state
    // + retry action (same pattern as spells/monsters/magic-items; the hook
    // has carried error/retry since bug-data-fetch-failure-silent-empty-state,
    // this lane was the deferred follow-up).
    if (equipmentError) {
        return (
            <div className="list">
                <StateMessage type="error" title="Could not load equipment items" message="Check your connection and try again.">
                    <button type="button" className="btn btn-sm btn-outline-primary no-print" onClick={retryEquipmentData}>
                        Try again
                    </button>
                </StateMessage>
            </div>
        );
    }

    const handleBookmarkChange = (index, isBookmarked) => {
        let updatedIndexes;
        if (isBookmarked) {
            updatedIndexes = [...bookmarkedIndexes, index];
        } else {
            updatedIndexes = bookmarkedIndexes.filter(i => i !== index);
        }
        setBookmarkedIndexes(updatedIndexes);
        setLocalStorageItem(LOCAL_STORAGE_KEYS.EQUIPMENT_ITEMS_BOOKMARKED, updatedIndexes);
    };

    return (
        <>
            <div className="list"><div className="page-header"><h1 className="card-title">Equipment</h1></div></div>
            <EquipmentFilterForm
                filter={filter}
                setFilter={setFilter}
                onFilterChange={filterChanged}
            />

            <WeaponPropertyDescription
                category={filter.category}
                property={filter.property}
                getWeaponPropertyDescription={getWeaponPropertyDescription}
            />

            {versionGatedTarget ? (
                <VersionGatedContentNotice
                    targetName={versionGatedTarget.target.name}
                    contentVersion={versionGatedTarget.contentVersion}
                    currentVersion={ruleVersion}
                    onSwitchVersion={switchToContentVersion}
                />
            ) : showHiddenTargetNotice && (
                <DeepLinkHiddenNotice targetName={hiddenTarget.name} onReveal={revealHiddenTarget} />
            )}

            {/* Genuine zero-match: same empty-state UX as the spells lane.
                Renders only after the loading/error early returns, and is
                suppressed while the hidden-target notice shows (its Reveal is
                the reset affordance for that situation). */}
            {filteredItems.length === 0 && !showHiddenTargetNotice && (
                <div className="list">
                    <EmptyFilterState subject="equipment items" onReset={resetFilters} />
                </div>
            )}

            <EquipmentItemList
                filteredItems={filteredItems}
                showEquipmentItem={showEquipmentItem}
                shownCard={shownCard}
                expandCard={expandCard}
                handleBookmarkChange={handleBookmarkChange}
                ruleVersion={ruleVersion}
            />
        </>
    );
}

export default EquipmentItems;
