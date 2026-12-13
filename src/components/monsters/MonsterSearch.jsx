import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMonsterFilter, MONSTER_DEFAULT_FILTER, loadMonsterFilter } from '../../hooks/useMonsterFilter';
import { useMonsterBookmarks } from '../../hooks/useMonsterBookmarks';
import { useHiddenDeepLinkTarget } from '../../hooks/useHiddenDeepLinkTarget';
import { useUrlFilterReapply } from '../../hooks/useUrlFilterReapply';
import { parseChallengeRating } from '../../utils/monsterUtils';
import { useMonsters } from '../../data/dataServiceHooks';
import { scrollIntoView } from '../../data/utils';
import { LOCAL_STORAGE_KEYS } from '../../utils/localStorage';
import DeepLinkHiddenNotice from '../common/DeepLinkHiddenNotice';
import EmptyFilterState from '../common/EmptyFilterState';
import FilterShareRow from '../common/FilterShareRow';
import FilterResetControl from '../common/FilterResetControl';
import StateMessage from '../common/StateMessage';
import { filterToParams, hasFilterParams, resetUrlParams } from '../../utils/monsterFilterUrl';
import { cardIndexParams, cardIndexFromParams } from '../../utils/cardIndexParams';
import Monster2024List from '../2024/monsters/Monster2024List';
import Monster2024FilterForm from '../2024/monsters/Monster2024FilterForm';
import Monster2024FilterControls from '../2024/monsters/Monster2024FilterControls';
import Loading from './Loading';

// An inverted numeric range (CR or XP min > max) passes through the UI
// handlers UNCLAMPED by design (the handlers store '' for cleared inputs and
// never compare min to max), so the lane genuinely matches 0 cards. The
// shared empty state carries an inline hint explaining the inversion —
// spells parity (3e9d9cb, 2026-12-11 backlog). Challenge rating takes
// precedence when BOTH ranges are inverted: exactly ONE hint line renders.
// Equal bounds are NOT inverted; the Number.isFinite guard skips the
// cleared-numeric sentinel ('' survives sanitizeFilter — a number min > ''
// would otherwise interpolate an empty "maximum") and NaN, which carry no
// speakable numbers. Well-ranged filters get no hint line (undefined).
function invertedRangeHint(filter) {
    const { challengeRatingMin, challengeRatingMax, xpMin, xpMax } = filter;
    if (Number.isFinite(challengeRatingMin) && Number.isFinite(challengeRatingMax)
        && challengeRatingMin > challengeRatingMax) {
        return `Your minimum challenge rating (${challengeRatingMin}) is higher than your maximum challenge rating (${challengeRatingMax}).`;
    }
    if (Number.isFinite(xpMin) && Number.isFinite(xpMax) && xpMin > xpMax) {
        return `Your minimum XP (${xpMin}) is higher than your maximum XP (${xpMax}).`;
    }
    return undefined;
}

function MonsterSearch() {
    const [searchParams, setSearchParams] = useSearchParams();

    // Fetch the consolidated monster list
    const { data: monstersData, loading: monstersLoading, error: monstersError, retry: retryMonstersData } = useMonsters();

    // Derive shownCard from URL params (shared cardIndexFromParams) — URL-derived, never state: the URL is the source of truth for expansion on Back/Forward.
    const shownCard = cardIndexFromParams(searchParams);

    // Scroll to shown card when it changes. Keyed on monstersLoading so a cold
    // deep link (?index=) scrolls once the list has rendered — on mount the list
    // is still loading and the target element does not exist yet. Uses the shared
    // scrollIntoView util (navbar offset), like the spells/magic-items lanes.
    useEffect(() => {
        if (shownCard && !monstersLoading) {
            requestAnimationFrame(() => scrollIntoView(shownCard));
        }
    }, [shownCard, monstersLoading]);

    // Use custom hooks for filter and bookmark logic. searchParams feeds the
    // hook's URL-first mount load (share-link parity, 2026-12-12 run 51).
    const { filter, setFilter, updateFilter, showMonster } = useMonsterFilter({ searchParams });
    // Back/Forward onto a filter-param URL re-applies that filter (shared
    // useUrlFilterReapply — sibling-lane Back-filter parity with the spells
    // lane, acc4acc). The mount-only load above stays intact; this re-runs
    // the SAME loadMonsterFilter precedence on location change.
    useUrlFilterReapply({ filterKey: LOCAL_STORAGE_KEYS.MONSTER_FILTER, searchParams, setFilter, hasFilterParams, loadFilter: loadMonsterFilter, defaults: MONSTER_DEFAULT_FILTER });
    const { updateMonstersWithBookmarks, handleBookmarkChange } = useMonsterBookmarks();

    const monstersWithBookmarks = updateMonstersWithBookmarks(monstersData || []);

    // Deep-link target hidden by the active filter(s): surface a notice with
    // a user-initiated reveal instead of a silent no-op. Filters are never
    // changed on load — only when the user clicks Reveal.
    const hiddenTarget = useHiddenDeepLinkTarget(shownCard, monstersWithBookmarks, showMonster);

    const revealHiddenTarget = () => {
        // Reset to the canonical defaults, widening the numeric ranges so the
        // reveal is guaranteed to uncover the target. The defaults now cover
        // the whole consolidated dataset (xpMax 155,000 = max XP in
        // monsters.json — bug-monster-default-xp-cap-hides-cr30), so the
        // widening is defense-in-depth for any future target above them.
        setFilter({
            ...MONSTER_DEFAULT_FILTER,
            challengeRatingMax: Math.max(
                MONSTER_DEFAULT_FILTER.challengeRatingMax,
                parseChallengeRating(hiddenTarget.challenge_rating)
            ),
            xpMax: Math.max(MONSTER_DEFAULT_FILTER.xpMax, hiddenTarget.xp || 0),
        });
        // The reset also strips the URL's filter params (spells
        // resetSpellFilters parity — a reload must not re-apply the hiding
        // params); ?index= survives, and a typed-filter reveal skips the URL
        // write entirely (no-churn guard).
        resetUrlParams(setSearchParams, searchParams);
        requestAnimationFrame(() => scrollIntoView(shownCard));
    };

    // Canonical-defaults reset for the filter-empty state's Reset button
    // (the hook's change effect persists it). The deep-link Reveal above
    // uses a widened reset instead — it must uncover the target. Both strip
    // the URL's filter params (hasFilterParams-guarded — no history churn
    // on the typed-filter path).
    const resetFilters = () => {
        setFilter({ ...MONSTER_DEFAULT_FILTER });
        resetUrlParams(setSearchParams, searchParams);
    };

    // Expand/collapse writes through the shared cardIndexParams updater:
    // expand MERGES ?index= into the existing params (a share-link filter
    // survives the expand), collapse strips ONLY ?index= (the filter params
    // remain). The old whole-query-string writes dropped the active filter
    // from the address bar (2026-12-12 run-60 backlog).
    const expandCard = (index, expanded) => {
        setSearchParams((prev) => cardIndexParams(prev, index, expanded));
    };

    if (monstersLoading) {
        return <Loading />;
    }

    // A failed data fetch is NOT a silent empty list — distinct error state
    // + retry action (bug-data-fetch-failure-silent-empty-state).
    if (monstersError) {
        return (
            <div className="list">
                <StateMessage type="error" title="Could not load monsters" message="Check your connection and try again.">
                    <button type="button" className="btn btn-sm btn-outline-primary no-print" onClick={retryMonstersData}>
                        Try again
                    </button>
                </StateMessage>
            </div>
        );
    }

    const filteredMonsters = monstersWithBookmarks.filter(showMonster);

    return (
            <>
            {/* Lane page heading — the rules-lane .page-header + h1.card-title
                pattern (Conditions.jsx): the lane's print/PDF title (print.css
                hides the navbar) and its on-screen top anchor. */}
            <div className="list">
                <div className="page-header">
                    <h1 className="card-title">Monster Search</h1>
                </div>
            </div>
            <Monster2024FilterForm>
                <Monster2024FilterControls filter={filter} updateFilter={updateFilter} />
                {/* In-form reset (2026-12-13 QA backlog): gated on non-default + results — the
                    zero-match case keeps the EmptyFilterState Reset as the sole affordance. */}
                <FilterResetControl filter={filter} defaults={MONSTER_DEFAULT_FILTER} hasResults={filteredMonsters.length > 0} onReset={resetFilters} />
            </Monster2024FilterForm>

            {/* Share row — the common FilterShareRow (spells parity): copies
                the lane's shareable URL built from the active filter. */}
            <FilterShareRow filter={filter} toParams={filterToParams} />

            {hiddenTarget && (
                <DeepLinkHiddenNotice targetName={hiddenTarget.name} onReveal={revealHiddenTarget} />
            )}

            {/* Genuine zero-match: same empty-state UX as the spells lane,
                including its inverted-range hint (spells parity). Renders
                only after the loading/error early returns, so a failed fetch
                never shows it. Suppressed while the hidden-target notice
                shows — its Reveal already resets the filters (one reset
                affordance per screen). */}
            {filteredMonsters.length === 0 && !hiddenTarget && (
                <div className="list">
                    <EmptyFilterState subject="monsters" onReset={resetFilters} hint={invertedRangeHint(filter)} />
                </div>
            )}

            <Monster2024List
                monsters={filteredMonsters}
                shownCard={shownCard}
                expandCard={expandCard}
                handleBookmarkChange={handleBookmarkChange}
            />
            </>
        );
}

export default MonsterSearch;
