import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useRuleVersion } from '../../context/RuleVersionContext';
import { useVersionedData } from '../../hooks/useVersionedData';
import Spell from './Spell';
import SpellFilter from './SpellFilter';
import { filterSpells } from '../../hooks/useSpellFilter';
import { useSpellPersistence } from '../../hooks/useSpellPersistence';
import { useHiddenDeepLinkTarget } from '../../hooks/useHiddenDeepLinkTarget';
import { useVersionGatedDeepLinkTarget } from '../../hooks/useVersionGatedDeepLinkTarget';
import { LOCAL_STORAGE_KEYS, getVersionedStorageKey, getLocalStorageItem, setLocalStorageItem, sanitizeFilter } from '../../utils/localStorage';
import { scrollIntoView } from '../../data/utils';
import StateMessage from '../common/StateMessage';
import EmptyFilterState from '../common/EmptyFilterState';
import DeepLinkHiddenNotice from '../common/DeepLinkHiddenNotice';
import VersionGatedContentNotice from '../common/VersionGatedContentNotice';
import { useBookmarks } from '../../hooks/useBookmarks';
import { useCopyLink } from '../../hooks/useCopyLink';
import { paramsToFilter, normalizeNameParam, hasFilterParams, stripFilterParams } from '../../utils/filterUrl';
import { clampFilterName } from '../../utils/filterName';
import { normalizeBookmarkedFilterValue } from '../../utils/bookmarkedFilter';
import './Spells.css';

const DEFAULT_SPELL_FILTER = { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: '', status: 'All', bookmarked: 'All' };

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

// Back/Forward onto a filter-param URL re-applies that filter (bug-spells-
// url-filter-params-not-reapplied-on-back): the filter loaded from ?params
// only at mount. hasFilterParams keeps the typed-filter path inert; the
// field-wise String compare makes the effect idempotent — a matching filter
// bails, so a mount load or StrictMode re-run causes no state/storage churn.
function useUrlFilterReapply(filterKey, searchParams, setFilter) {
    useEffect(() => {
        if (!hasFilterParams(searchParams)) {
            return;
        }
        const next = loadSpellFilter(filterKey, searchParams);
        setFilter((prev) => (Object.keys(DEFAULT_SPELL_FILTER).every((key) => String(prev[key]) === String(next[key])) ? prev : next));
    }, [filterKey, searchParams, setFilter]);
}

function Spells() {
    const { ruleVersion, setRuleVersion } = useRuleVersion();
    const [searchParams, setSearchParams] = useSearchParams();

    // Version-aware storage key for filter
    const filterKey = getVersionedStorageKey(LOCAL_STORAGE_KEYS.SPELL_FILTER, ruleVersion);

    // Version-aware data fetching
    const { data: spellsData, loading: spellsLoading, error: spellsError, retry: retrySpellsData } = useVersionedData('spells');

    // Filter state with default value and localStorage initialization
    const [filter, setFilter] = useState(() => loadSpellFilter(filterKey, searchParams));

    // A rule version toggle swaps the versioned filter key: swap in the new
    // version's saved filter during render (React's "adjusting state when a
    // prop changes" pattern) so the save effect below never persists the
    // previous version's filter into the newly-active version's key.
    const [filterKeyLoaded, setFilterKeyLoaded] = useState(filterKey);
    if (filterKeyLoaded !== filterKey) {
        setFilterKeyLoaded(filterKey);
        setFilter(loadSpellFilter(filterKey, searchParams));
    }
    useUrlFilterReapply(filterKey, searchParams, setFilter);

    // An over-length ?name= clamps into the filter above, but the raw param
    // stays in the address bar — normalize it once on mount (idempotent).
    useEffect(() => {
        normalizeNameParam();
    }, []);

    // Save filter to versioned localStorage whenever it changes
    useEffect(() => {
        setLocalStorageItem(filterKey, filter);
    }, [filterKey, filter]);

    // Derive shownCard from URL params (normalize spaces to hyphens to match card indices)
    const shownCard = (searchParams.get('index') || '').replace(/[\s+]/g, '-');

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

    const revealHiddenTarget = () => {
        resetSpellFilters(setFilter, setSearchParams, searchParams);
        requestAnimationFrame(() => scrollIntoView(shownCard));
    };
    const switchToContentVersion = () => {
        setRuleVersion(versionGatedTarget.contentVersion);
        requestAnimationFrame(() => scrollIntoView(shownCard));
    };

    // Share-row copy state extracted to useCopyLink (component sits at the
    // max-lines-per-function cap): "Link copied" status (2s) plus the
    // manual-copy fallback URL when a clipboard write is denied.
    const { copied, copyFailedUrl, copyLink } = useCopyLink(filter);

    const expandCard = (index, expanded) => {
        if (expanded) {
            setSearchParams({ index });
        } else {
            setSearchParams({});
        }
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
            <SpellFilter filter={filter} onFilterChange={setFilter} />

            <div className="spell-share no-print">
                <button type="button" className="btn btn-sm btn-outline-primary" onClick={copyLink}>
                    <i className="fa-solid fa-link" aria-hidden="true"></i> Copy link
                </button>
                {copied && <span className="spell-share-copied" role="status">Link copied</span>}
                {copyFailedUrl && (
                    <div className="spell-share-fallback">
                        <span className="spell-share-failed" role="status">
                            Couldn&apos;t copy the link — copy it manually:
                        </span>
                        <input
                            type="text"
                            readOnly
                            className="form-control form-control-sm spell-share-fallback-input"
                            value={copyFailedUrl}
                            aria-label="Link to copy manually"
                            onFocus={(e) => e.target.select()}
                        />
                    </div>
                )}
            </div>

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
                    <EmptyFilterState subject="spells" onReset={() => resetSpellFilters(setFilter, setSearchParams, searchParams)} hint={invertedLevelRangeHint(filter)} />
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
