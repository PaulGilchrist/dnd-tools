import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMonsterFilter, MONSTER_DEFAULT_FILTER } from '../../hooks/useMonsterFilter';
import { useMonsterBookmarks } from '../../hooks/useMonsterBookmarks';
import { useHiddenDeepLinkTarget } from '../../hooks/useHiddenDeepLinkTarget';
import { parseChallengeRating } from '../../utils/monsterUtils';
import { useMonsters } from '../../data/dataServiceHooks';
import { scrollIntoView } from '../../data/utils';
import DeepLinkHiddenNotice from '../common/DeepLinkHiddenNotice';
import EmptyFilterState from '../common/EmptyFilterState';
import StateMessage from '../common/StateMessage';
import Monster2024List from '../2024/monsters/Monster2024List';
import Monster2024FilterForm from '../2024/monsters/Monster2024FilterForm';
import Monster2024FilterControls from '../2024/monsters/Monster2024FilterControls';
import Loading from './Loading';

function MonsterSearch() {
    const [searchParams, setSearchParams] = useSearchParams();

    // Fetch the consolidated monster list
    const { data: monstersData, loading: monstersLoading, error: monstersError, retry: retryMonstersData } = useMonsters();

    // Derive shownCard from URL params (normalize spaces to hyphens to match card indices)
    const shownCard = (searchParams.get('index') || '').replace(/[\s+]/g, '-');

    // Scroll to shown card when it changes. Keyed on monstersLoading so a cold
    // deep link (?index=) scrolls once the list has rendered — on mount the list
    // is still loading and the target element does not exist yet. Uses the shared
    // scrollIntoView util (navbar offset), like the spells/magic-items lanes.
    useEffect(() => {
        if (shownCard && !monstersLoading) {
            requestAnimationFrame(() => scrollIntoView(shownCard));
        }
    }, [shownCard, monstersLoading]);

    // Use custom hooks for filter and bookmark logic
    const { filter, setFilter, updateFilter, showMonster } = useMonsterFilter();
    const { updateMonstersWithBookmarks, handleBookmarkChange } = useMonsterBookmarks();

    const monstersWithBookmarks = updateMonstersWithBookmarks(monstersData || []);

    // Deep-link target hidden by the active filter(s): surface a notice with
    // a user-initiated reveal instead of a silent no-op. Filters are never
    // changed on load — only when the user clicks Reveal.
    const hiddenTarget = useHiddenDeepLinkTarget(shownCard, monstersWithBookmarks, showMonster);

    const revealHiddenTarget = () => {
        // Reset to the canonical defaults, widening the numeric ranges so the
        // reveal is guaranteed to uncover the target: six monsters carry
        // 155,000 XP, above the default xpMax of 150,000, so a plain reset
        // would leave them (and their notice) in place.
        setFilter({
            ...MONSTER_DEFAULT_FILTER,
            challengeRatingMax: Math.max(
                MONSTER_DEFAULT_FILTER.challengeRatingMax,
                parseChallengeRating(hiddenTarget.challenge_rating)
            ),
            xpMax: Math.max(MONSTER_DEFAULT_FILTER.xpMax, hiddenTarget.xp || 0),
        });
        requestAnimationFrame(() => scrollIntoView(shownCard));
    };

    // Canonical-defaults reset for the filter-empty state's Reset button
    // (the hook's change effect persists it). The deep-link Reveal above
    // uses a widened reset instead — it must uncover the target.
    const resetFilters = () => setFilter({ ...MONSTER_DEFAULT_FILTER });

    const expandCard = (index, expanded) => {
        if (expanded) {
            setSearchParams({ index });
        } else {
            setSearchParams({});
        }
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
            </Monster2024FilterForm>

            {hiddenTarget && (
                <DeepLinkHiddenNotice targetName={hiddenTarget.name} onReveal={revealHiddenTarget} />
            )}

            {/* Genuine zero-match: same empty-state UX as the spells lane.
                Renders only after the loading/error early returns, so a
                failed fetch never shows it. Suppressed while the hidden-target
                notice shows — its Reveal already resets the filters (one reset
                affordance per screen). */}
            {filteredMonsters.length === 0 && !hiddenTarget && (
                <div className="list">
                    <EmptyFilterState subject="monsters" onReset={resetFilters} />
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
