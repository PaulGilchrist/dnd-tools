import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAbilityScores } from '../../data/dataService';
import { scrollIntoView } from '../../data/utils';
import { normaliseIndexParam } from '../../utils/slug';
import AbilityScore from './AbilityScore';
import Only5eContentNotice from '../common/Only5eContentNotice';
import StateMessage from '../common/StateMessage';


function AbilityScores() {
    // Derive shownCard from the URL so a cold ?index= deep link expands + scrolls the card and
    // expanding writes the param back (Conditions.jsx / Races.jsx pattern). normaliseIndexParam
    // slug-normalises the param so it matches the card's DOM id (abilityScore.index) however typed.
    const [searchParams, setSearchParams] = useSearchParams();
    const shownCard = normaliseIndexParam(searchParams.get('index') || '');

    // Fetch data
    const { data: abilityScoresData, loading, error, retry } = useAbilityScores();

    // Scroll to the deep-linked card once data is loaded — the effect deps include the data so the
    // scroll fires after the cards render, not during the loading state (Races.jsx pattern). Only
    // scroll when the target actually exists, so a garbage ?index= is a silent no-op.
    useEffect(() => {
        if (abilityScoresData && abilityScoresData.length > 0 && shownCard) {
            const target = abilityScoresData.find((abilityScore) => abilityScore.index === shownCard);
            if (target) {
                scrollIntoView(shownCard);
            }
        }
    }, [abilityScoresData, shownCard]);

    if (loading) {
        return <div className="list"><div>Loading ability scores...</div></div>;
    }

    // A failed data fetch is NOT a silent empty list — distinct error state +
    // retry action (same pattern as the filter lanes; the deferred remainder
    // of bug-data-fetch-failure-silent-empty-state).
    if (error) {
        return (
            <div className="list">
                <StateMessage type="error" title="Could not load ability scores" message="Check your connection and try again.">
                    <button type="button" className="btn btn-sm btn-outline-primary no-print" onClick={retry}>
                        Try again
                    </button>
                </StateMessage>
            </div>
        );
    }

    const expandCard = (index, expanded) => {
        if (expanded) {
            setSearchParams({ index });
        } else {
            setSearchParams({});
        }
    };

    return (
             <div className="list">
                 {/* Above the page-header, matching the 2024-only pages' top-of-page banner placement. */}
                 <Only5eContentNotice />
                 <div className="page-header">
                     <h1 className="card-title">Ability Scores</h1>
                     <div className="page-description">All creatures-characters and monsters-have six abilities that measure physical and mental characteristics, as detailed below</div>
                 </div>
                 {abilityScoresData?.map((abilityScore) => (
                     /* No id here: the id moved onto the inner AbilityScore card
                        (it carried none), so getElementById(index) returns the
                        card that toggles .active — lane-uniform with the other
                        expandable lanes (d83b305 pattern). */
                     <div key={abilityScore.index}>
                         <AbilityScore 
                            abilityScore={abilityScore}
                            expand={shownCard === abilityScore.index}
                            onExpand={(expanded) => expandCard(abilityScore.index, expanded)}
                         />
                     </div>
                 ))}
             </div>
         );
}

export default AbilityScores;
