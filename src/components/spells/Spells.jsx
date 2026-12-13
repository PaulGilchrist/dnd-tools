import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useRuleVersion } from '../../context/RuleVersionContext';
import { useVersionedData } from '../../hooks/useVersionedData';
import Spell from './Spell';
import SpellFilter from './SpellFilter';
import FilterFreshStartNotice from './FilterFreshStartNotice';
import { versionSwitchFilterDrop } from './filterFreshStartHint';
import { filterSpells } from '../../hooks/useSpellFilter';
import { useSpellPersistence } from '../../hooks/useSpellPersistence';
import { useHiddenDeepLinkTarget } from '../../hooks/useHiddenDeepLinkTarget';
import { useVersionGatedDeepLinkTarget } from '../../hooks/useVersionGatedDeepLinkTarget';
import { useUrlFilterReapply } from '../../hooks/useUrlFilterReapply';
import { LOCAL_STORAGE_KEYS, getVersionedStorageKey, getLocalStorageItem, setLocalStorageItem, sanitizeFilter } from '../../utils/localStorage';
import { DEFAULT_SPELL_FILTER } from '../../utils/spellFilterDefaults';
import { scrollIntoView } from '../../data/utils';
import StateMessage from '../common/StateMessage';
import EmptyFilterState from '../common/EmptyFilterState';
import DeepLinkHiddenNotice from '../common/DeepLinkHiddenNotice';
import VersionGatedContentNotice from '../common/VersionGatedContentNotice';
import { useBookmarks } from '../../hooks/useBookmarks';
import FilterShareRow from '../common/FilterShareRow';
import FilterResetControl from '../common/FilterResetControl';
import { filterToParams, paramsToFilter, normalizeNameParam, hasFilterParams, stripFilterParams } from '../../utils/filterUrl';
import { cardIndexParams, cardIndexFromParams } from '../../utils/cardIndexParams';
import { clampFilterName } from '../../utils/filterName';
import { normalizeBookmarkedFilterValue } from '../../utils/bookmarkedFilter';

// Load the filter for a versioned storage key: URL params take precedence,
// then the version's saved filter, then defaults. Both untrusted paths
// normalize the legacy persisted 'Bookmarked' value to 'true' (same
// Bookmarked Only meaning — the 2026-12-10 contract) so the select and the
// predicate agree; the mount-time save persists the normalized value.
function loadSpellFilter(filterKey, searchParams) {
    const fromUrl = paramsToFilter(searchParams, DEFAULT_SPELL_FILTER);
    if (fromUrl) {
        // paramsToFilter already clamps the name
        return { ...fromUrl, bookmarked: normalizeBookmarkedFilterValue(fromUrl.bookmarked) };
    }
    const savedFilter = getLocalStorageItem(filterKey);
    if (!savedFilter) {
        return { ...DEFAULT_SPELL_FILTER };
    }
    const sanitized = sanitizeFilter(DEFAULT_SPELL_FILTER, savedFilter);
    // Persisted names bypass the input's maxLength (hand-edited storage or
    // pre-clamp writes) — clamp so the length alert can't survive a reload.
    return {
        ...sanitized,
        name: clampFilterName(sanitized.name),
        bookmarked: normalizeBookmarkedFilterValue(sanitized.bookmarked)
    };
}

// An inverted level range (levelMin > levelMax) passes through the URL and
// UI handlers UNCLAMPED by design (filterUrl.js URL-vs-UI parity: the
// handlers coerce 0/NaN only, never compare min to max), so the lane
// genuinely matches 0 cards. The shared empty state carries an inline hint
// explaining the inversion (2026-12-11 backlog — unexplained EmptyFilterState).
// Equal bounds are NOT inverted; the Number.isFinite guard skips the
// cleared-numeric sentinel ('' survives sanitizeFilter) and NaN, which carry
// no speakable numbers. Well-ranged filters get no hint line (undefined).
function invertedLevelRangeHint(filter) {
    const { levelMin, levelMax } = filter;
    if (Number.isFinite(levelMin) && Number.isFinite(levelMax) && levelMin > levelMax) {
        return `Your minimum level (${levelMin}) is higher than your maximum level (${levelMax}).`;
    }
    return undefined;
}

// Reset path (2026-12-11 QA — a reload reverted a deep-link-loaded reset):
// the URL takes precedence over localStorage on load, so a Reset that only
// restored the filter state left the old query in the address bar and the
// next reload re-applied it. Reset — and the hidden-notice Reveal, the same
// filter-reset action — now ALSO strips the URL's filter params, keeping
// non-filter params (?index=) alive via stripFilterParams. The hasFilterParams
// guard skips the URL write when the address bar carries no filter params
// (the typed-filter case — no duplicate history entry, the lane's no-churn
// discipline).
function resetSpellFilters(setFilter, setSearchParams, searchParams) {
    setFilter({ ...DEFAULT_SPELL_FILTER });
    if (hasFilterParams(searchParams)) {
        setSearchParams(stripFilterParams(searchParams));
    }
}

function Spells() {
    const { ruleVersion, setRuleVersion, versionSwitch } = useRuleVersion();
    const [searchParams, setSearchParams] = useSearchParams();

    // Version-aware storage key for filter
    const filterKey = getVersionedStorageKey(LOCAL_STORAGE_KEYS.SPELL_FILTER, ruleVersion);

    // Version-aware data fetching
    const { data: spellsData, loading: spellsLoading, error: spellsError, retry: retrySpellsData } = useVersionedData('spells');

    // Filter state with default value and localStorage initialization
    const [filter, setFilter] = useState(() => loadSpellFilter(filterKey, searchParams));

    // First-flip fresh-filter hint decision (2026-12-13 QA backlog), made ONCE
    // at lane MOUNT time: a cold first flip fetches the incoming version's
    // dataset, and the save effect below seeds the incoming key BEFORE the
    // notice mounts — the key-absent check must run before that write. The
    // decision consumes the MOUNT filter: a URL filter param carries its
    // filter across (loadSpellFilter's URL branch wins), so the hint is only
    // owed when the mount genuinely loads defaults.
    const [freshStartFromVersion] = useState(() => versionSwitchFilterDrop(versionSwitch, ruleVersion, filter));

    // A rule version toggle swaps the versioned filter key: swap in the new
    // version's saved filter during render (React's "adjusting state when a
    // prop changes" pattern) so the save effect below never persists the
    // previous version's filter into the newly-active version's key.
    const [filterKeyLoaded, setFilterKeyLoaded] = useState(filterKey);
    if (filterKeyLoaded !== filterKey) {
        setFilterKeyLoaded(filterKey);
        setFilter(loadSpellFilter(filterKey, searchParams));
    }
    // Back/Forward onto a filter-param URL re-applies that filter (the shared
    // hook — extracted here for the sibling lanes' Back-filter parity;
    // bug-spells-url-filter-params-not-reapplied-on-back).
    useUrlFilterReapply({ filterKey, searchParams, setFilter, hasFilterParams, loadFilter: loadSpellFilter, defaults: DEFAULT_SPELL_FILTER });

    // An over-length ?name= clamps into the filter above, but the raw param
    // stays in the address bar — normalize it once on mount (idempotent).
    useEffect(() => {
        normalizeNameParam();
    }, []);

    // Save filter to versioned localStorage whenever it changes
    useEffect(() => {
        setLocalStorageItem(filterKey, filter);
    }, [filterKey, filter]);

    // Derive shownCard from URL params (shared cardIndexFromParams) — URL-derived, never state: the URL is the source of truth for expansion on Back/Forward.
    const shownCard = cardIndexFromParams(searchParams);

    // Scroll to shown card when it changes
    useEffect(() => {
        if (shownCard) {
            requestAnimationFrame(() => scrollIntoView(shownCard));
        }
    }, [shownCard]);

    // Use extracted hooks with versioning
    const { knownSpells, preparedSpells, addKnown, removeKnown, addPrepared, removePrepared } = useSpellPersistence({ ruleVersion });
    const { bookmarked, toggle: toggleBookmark } = useBookmarks(
        getVersionedStorageKey(LOCAL_STORAGE_KEYS.SPELLS_BOOKMARKED, ruleVersion)
    );

    // Derive enhanced spells from data + persistence state
    const spells = spellsData && spellsData.length > 0 ? spellsData.map(spell => ({
        ...spell,
        known: knownSpells.includes(spell.index),
        prepared: preparedSpells.includes(spell.index),
        bookmarked: bookmarked.includes(spell.index)
    })) : [];

    // Deep-link notices, both user-initiated (nothing changes on load): a target
    // gated out by the ACTIVE rule version gets a version-aware notice — the
    // filter-reset Reveal cannot uncover it — otherwise DeepLinkHiddenNotice.
    const versionGatedTarget = useVersionGatedDeepLinkTarget(shownCard, spells, ruleVersion, 'spells');
    const hiddenTarget = useHiddenDeepLinkTarget(shownCard, spells, (spell) => filterSpells(filter, spell));
    // The hidden notice's own condition: while it shows, EmptyFilterState is suppressed — its Reveal already resets the filters (one reset affordance per screen).
    const showHiddenTargetNotice = !versionGatedTarget && Boolean(hiddenTarget);

    // The lane's canonical-defaults reset — ONE handler shared by the Reveal,
    // the EmptyFilterState Reset, and the in-form FilterResetControl (persist/strip parity).
    const resetFilters = () => resetSpellFilters(setFilter, setSearchParams, searchParams);

    const revealHiddenTarget = () => {
        resetFilters();
        requestAnimationFrame(() => scrollIntoView(shownCard));
    };
    const switchToContentVersion = () => {
        setRuleVersion(versionGatedTarget.contentVersion);
        requestAnimationFrame(() => scrollIntoView(shownCard));
    };

    // Expand/collapse writes through the shared cardIndexParams updater:
    // expand MERGES ?index= into the existing params (a share-link filter
    // survives the expand), collapse strips ONLY ?index= (2026-12-12
    // run-60 backlog — the old whole-query-string writes dropped it).
    const expandCard = (index, expanded) => {
        setSearchParams((prev) => cardIndexParams(prev, index, expanded));
    };

    const handleKnownChange = (index, isKnown) => {
        if (isKnown) {
            addKnown(index);
        } else {
            removeKnown(index);
            // If unmarking known and spell is prepared, also unprepare
            if (spells.find(s => s.index === index)?.prepared) {
                removePrepared(index);
            }
        }
    };

    const handlePreparedChange = (index, isPrepared) => {
        if (isPrepared) {
            addPrepared(index);
            // If preparing and not known, also mark as known
            if (!spells.find(s => s.index === index)?.known) {
                addKnown(index);
            }
        } else {
            removePrepared(index);
        }
    };

    const handleBookmarkChange = (index, isBookmarked) => {
        toggleBookmark(index, isBookmarked);
    };

    if (spellsLoading) {
        return <div className="list"><StateMessage type="loading" title="Loading spells..." /></div>;
    }

    // A failed data fetch is NOT a filter-empty result — distinct error state
    // + retry action (bug-data-fetch-failure-silent-empty-state).
    if (spellsError) {
        return (
            <div className="list">
                <StateMessage type="error" title="Could not load spells" message="Check your connection and try again.">
                    <button type="button" className="btn btn-sm btn-outline-primary no-print" onClick={retrySpellsData}>
                        Try again
                    </button>
                </StateMessage>
            </div>
        );
    }

    const filteredSpells = spells.filter((spell) => filterSpells(filter, spell));

    return (
        <>
            <div className="list">
                <div className="page-header"><h1 className="card-title">Spells</h1></div>
            </div>
            <SpellFilter filter={filter} onFilterChange={setFilter}>
                <FilterResetControl filter={filter} defaults={DEFAULT_SPELL_FILTER} hasResults={filteredSpells.length > 0} onReset={resetFilters} />
            </SpellFilter>
            {/* Transient first-flip hint (2026-12-13 QA backlog) — decision made at mount, auto-dismissing. */}
            <FilterFreshStartNotice fromVersion={freshStartFromVersion} ruleVersion={ruleVersion} />

            {/* Share row extracted to the common FilterShareRow (share-affordance
                parity across the filter lanes): Copy-link + "Link copied" status
                + the manual-copy fallback when a clipboard write is denied. */}
            <FilterShareRow filter={filter} toParams={filterToParams} />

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

            {/* Spells List */}
            <div className="list">
                {filteredSpells.length === 0 && !showHiddenTargetNotice && (
                    <EmptyFilterState subject="spells" onReset={resetFilters} hint={invertedLevelRangeHint(filter)} />
                )}
                {filteredSpells.map((spell) => (
                    /* No id here: the inner SpellCard carries id={spell.index};
                       duplicating it on the wrapper is invalid HTML. */
                    <div key={spell.index}>
                        <Spell
                            spell={spell}
                            expand={shownCard === spell.index}
                            onExpand={(expanded) => expandCard(spell.index, expanded)}
                            onKnownChange={handleKnownChange}
                            onPreparedChange={handlePreparedChange}
                            onBookmarkChange={handleBookmarkChange}
                        />
                    </div>
                ))}
            </div>
        </>
    );
}

export default Spells;
