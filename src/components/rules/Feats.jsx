import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useVersionedData } from '../../hooks/useVersionedData';
import { useVersionGatedDeepLinkTarget } from '../../hooks/useVersionGatedDeepLinkTarget';
import { useHiddenDeepLinkTarget } from '../../hooks/useHiddenDeepLinkTarget';
import { useRuleVersion } from '../../context/RuleVersionContext';
import { scrollIntoView } from '../../data/utils';
import { LOCAL_STORAGE_KEYS, getVersionedStorageKey, getLocalStorageItem, setLocalStorageItem, sanitizeFilter, savedFilterNeedsRewrite } from '../../utils/localStorage';
import { slugify, normaliseIndexParam } from '../../utils/slug';
import Feat from './Feat';
import Feat2024 from '../2024/feats/Feat2024';
import Feat2024Filter from '../2024/feats/Feat2024Filter';
import VersionGatedContentNotice from '../common/VersionGatedContentNotice';
import DeepLinkHiddenNotice from '../common/DeepLinkHiddenNotice';
import EmptyFilterState from '../common/EmptyFilterState';
import StateMessage from '../common/StateMessage';
import FilterResetControl from '../common/FilterResetControl';

// Canonical 2024 filter defaults — mirrors EquipmentItems.jsx's
// DEFAULT_EQUIPMENT_FILTER; the empty-state Reset restores exactly these.
const DEFAULT_FEAT_FILTER = { name: '', type: 'All', repeatable: 'All', minLevel: 0, abilityScore: 'All' };

// Legacy persisted-name normalization — the lane-side application of the
// normalizeBookmarkedFilterValue precedent (src/utils/bookmarkedFilter.js):
// pre-refactor filter forms persisted the literal 'All' in the feats name
// field, but the name axis (showFeat) treats ANY non-empty name as a literal
// substring, so a persisted name:'All' emptied the 2024 lane on cold visit.
// Normalize to '' (no name filter) at the storage-load point only; the mount
// seed effect then converges storage back. Inherently 2024-only — the 5e
// branch of the loader never reads storage.
function normalizeLegacyFeatFilterName(filter) {
    if (filter.name === 'All') {
        return { ...filter, name: '' };
    }
    return filter;
}

// Filter predicate — module-level (filter passed in) like the magic-items
// lane's showMagicItem, so the list render and the hidden-target check share
// ONE predicate (the shared hook calls it per item).
function showFeat(feat, filter, ruleVersion) {
    // The feats filter UI is 2024-only — 5e passes everything through.
    if (ruleVersion !== '2024') return true;

    if (filter.name && !feat.name.toLowerCase().includes(filter.name.toLowerCase())) {
        return false;
    }
    if (filter.type !== 'All' && feat.type !== filter.type) {
        return false;
    }
    if (filter.repeatable === 'Yes' && !feat.repeatable) {
        return false;
    }
    if (filter.repeatable === 'No' && feat.repeatable) {
        return false;
    }
    const minLevel = filter.minLevel || 0;
    if (feat.prerequisites?.level && feat.prerequisites.level < minLevel) {
        return false;
    }
    if (filter.abilityScore !== 'All') {
        if (!feat.prerequisites?.ability_scores) return false;
        const hasAbility = feat.prerequisites.ability_scores.some(
            abs => abs.name === filter.abilityScore
        );
        if (!hasAbility) return false;
    }

    return true;
}

function Feats() {
    const [searchParams, setSearchParams] = useSearchParams();
    const { ruleVersion, setRuleVersion } = useRuleVersion();

    // Version-aware storage key for the filter (featFilter -> featFilter2024 under 2024),
    // mirroring Races.jsx and Spells.jsx — the feats filter UI is 2024-only in practice.
    const filterKey = getVersionedStorageKey(LOCAL_STORAGE_KEYS.FEAT_FILTER, ruleVersion);

    // Derive shownCard from URL params. 2024 feats have no usable id (the card is keyed on
    // `feat.name`, which contains spaces), so both sides go through the same slugify.
    const shownCard = normaliseIndexParam(searchParams.get('index') || '');

    // Filter state for 2024 feats
    const [filter, setFilter] = useState(() => {
        if (ruleVersion !== '2024') return { name: '' };
        const savedFilter = getLocalStorageItem(filterKey);
        if (savedFilter) {
            return normalizeLegacyFeatFilterName(sanitizeFilter(DEFAULT_FEAT_FILTER, savedFilter));
        }
        return { ...DEFAULT_FEAT_FILTER };
    });

    // Scroll to shown card when it changes
    useEffect(() => {
        if (shownCard) {
            requestAnimationFrame(() => scrollIntoView(shownCard));
        }
    }, [shownCard]);

    // Seed/repair the 2024 filter: write when nothing is saved yet, or when
    // the saved value differs from the cleaned in-memory filter (sanitizeFilter
    // type repairs — the same mount-convergence contract EquipmentItems.jsx
    // applies; the effect-persist lanes get it from their unconditional write).
    // Compare-before-write keeps it idempotent. 2024-only by design — leave
    // that scoping alone.
    useEffect(() => {
        if (ruleVersion === '2024') {
            const savedFilter = getLocalStorageItem(filterKey);
            if (savedFilterNeedsRewrite(savedFilter, filter)) {
                setLocalStorageItem(filterKey, filter);
            }
        }
    }, [ruleVersion, filter, filterKey]);

    // Fetch versioned data
    const { data: featsData, loading: featsLoading, error: featsError, retry: retryFeats } = useVersionedData('feats');

    // Cross-version deep-link target: a ?index= feat that exists only in the
    // OTHER rule version's dataset (e.g. a 2024-only feat under 5e) renders no
    // card — previously a silent no-op. The sibling hook lazily warms the shared
    // data cache so the notice's switch action re-renders network-free, mirroring
    // the Spells.jsx / EquipmentItems.jsx wiring (de006d2).
    const versionGatedTarget = useVersionGatedDeepLinkTarget(shownCard, featsData, ruleVersion, 'feats');

    const switchToContentVersion = () => {
        setRuleVersion(versionGatedTarget.contentVersion);
        requestAnimationFrame(() => scrollIntoView(shownCard));
    };

    // Deep-link index derivation: the lane keys cards and ?index= params on
    // slugify(name) — mirror that key space for the shared hidden-target hook.
    const indexedFeats = useMemo(
        () => (featsData || []).map((feat) => ({ ...feat, index: slugify(feat.name) })),
        [featsData]
    );

    // Deep-link target hidden by the active filter(s): notice + user-initiated
    // reveal instead of a silent no-op (sibling-lane contract). Inert under 5e.
    const hiddenTarget = useHiddenDeepLinkTarget(shownCard, indexedFeats, (item) => showFeat(item, filter, ruleVersion));

    const expandCard = (key, expanded) => {
        if (expanded) {
            setSearchParams({ index: key });
        } else {
            setSearchParams({});
        }
    };

    // Shared filter write-through: this lane persists via the filter form's
    // handler (the mount-time effect only rewrites when the saved value
    // differs from the cleaned filter), so every mutation — empty-state Reset
    // and in-form FilterResetControl alike — writes through explicitly,
    // mirroring EquipmentItems.resetFilters.
    const filterChanged = (newFilter) => {
        setFilter(newFilter);
        setLocalStorageItem(filterKey, newFilter);
    };

    const resetFilters = () => {
        filterChanged({ ...DEFAULT_FEAT_FILTER });
    };

    // Deep-link Reveal: reset to canonical defaults (write-through persists),
    // then scroll once the target renders — the URL keeps ?index=.
    const revealHiddenTarget = () => {
        resetFilters();
        requestAnimationFrame(() => scrollIntoView(shownCard));
    };

    if (featsLoading) {
        return <div className="list"><div>Loading feats...</div></div>;
    }

    // A failed data fetch is NOT a filter-empty result — distinct error state + retry (bug-data-fetch-error-state-remaining-lanes).
    if (featsError) {
        return (
            <div className="list">
                <StateMessage type="error" title="Could not load feats" message="Check your connection and try again.">
                    <button type="button" className="btn btn-sm btn-outline-primary no-print" onClick={retryFeats}>
                        Try again
                    </button>
                </StateMessage>
            </div>
        );
    }

    const filteredFeats = featsData ? featsData.filter((feat) => showFeat(feat, filter, ruleVersion)) : [];
    const is2024 = ruleVersion === '2024';

    return (
        <div className="list">
            {/* Shared page heading: previously rendered only in the 5e branch,
                leaving the 2024 branch with no <h1> at all. Hoisted so both
                versions render the identical heading — one h1 per page, matching
                WeaponMastery2024 / Backgrounds2024 / Maneuvers2024 — above the
                2024 filter and the list. */}
            <div className="page-header">
                <h1 className="card-title">Feats</h1>
                <div className="page-description">Feats are special features not tied to a character class. A feat represents a talent or an area of expertise that gives a character special capabilities. It embodies training, experience, and abilities beyond what a class provides. The sections below explain the parts of a feat and list a variety of feat options separated into categories. Your background gives you a feat, and at certain levels, your class gives you the Ability Score Improvement feat or the choice of another feat for which you qualify. By whatever means you acquire a feat, you can take it only once unless its description says otherwise.</div>
            </div>
            {is2024 && (
                <Feat2024Filter filter={filter} onFilterChange={filterChanged}>
                    <FilterResetControl filter={filter} defaults={DEFAULT_FEAT_FILTER} hasResults={filteredFeats.length > 0} onReset={resetFilters} />
                </Feat2024Filter>
            )}
            {/* Cross-version deep-link target: notice above the list, mirroring
                Spells.jsx / EquipmentItems.jsx — the list still renders; only
                the target card cannot exist under the active version. */}
            {versionGatedTarget && (
                <VersionGatedContentNotice
                    targetName={versionGatedTarget.target.name}
                    contentVersion={versionGatedTarget.contentVersion}
                    currentVersion={ruleVersion}
                    onSwitchVersion={switchToContentVersion}
                />
            )}
            {/* Deep-link target hidden by the active filter(s): notice +
                user-initiated reveal instead of a silent no-op — the
                sibling-lane contract (d62976c). Mutually exclusive with the
                gated notice above: a gated target is absent from this
                dataset, so the hidden hook can never see it. */}
            {hiddenTarget && (
                <DeepLinkHiddenNotice targetName={hiddenTarget.name} onReveal={revealHiddenTarget} />
            )}
            {/* Genuine zero-match under 2024: the feats lane rendered a SILENT
                empty list here (bug-feats-lane-silent-empty-state) — the same
                UX as spells/monsters/magic-items/equipment since the
                empty-state-parity work. The featsData gate is now
                defense-in-depth (the error early return above already keeps a
                failed fetch from blaming the filters); 5e has no filter UI.
                Suppressed while the hidden-target notice shows — its Reveal
                already resets the filters (one reset affordance per screen). */}
            {is2024 && featsData && filteredFeats.length === 0 && !hiddenTarget && (
                <EmptyFilterState subject="feats" onReset={resetFilters} />
            )}
            {is2024 ? (
                filteredFeats.map((feat) => {
                    const featId = slugify(feat.name);
                    return (
                        // No id on the wrapper: Feat2024 already puts the slug on the card, and two
                        // identical ids in one document is invalid HTML.
                        <div key={feat.name}>
                            <Feat2024
                                feat={feat}
                                expand={shownCard === featId}
                                onExpand={(expanded) => expandCard(featId, expanded)}
                            />
                        </div>
                    );
                })
            ) : (
                filteredFeats.map((feat) => (
                    // No id on the wrapper: Feat already puts id={feat.index} on the card, and
                    // two identical ids in one document is invalid HTML — mirrors the 2024
                    // branch above and the d83b305 cleanup in spells/monsters/equipment.
                    <div key={feat.index}>
                        <Feat
                            feat={feat}
                            expand={shownCard === feat.index}
                            onExpand={(expanded) => expandCard(feat.index, expanded)}
                        />
                    </div>
                ))
            )}
        </div>
    );
}

export default Feats;
