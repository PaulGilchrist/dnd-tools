import { useState } from 'react';
import { useAbilityScores } from '../../data/dataService';
import { scrollIntoView } from '../../data/utils';
import AbilityScore from './AbilityScore';
import Only5eContentNotice from '../common/Only5eContentNotice';


function AbilityScores() {
    const [shownCard, setShownCard] = useState('');

    // Fetch data
    const { data: abilityScoresData, loading } = useAbilityScores();

    const expandCard = (index, expanded) => {
        if (expanded) {
            setShownCard(index);
            scrollIntoView(index);
        } else {
            setShownCard('');
        }
    };

    if (loading) {
        return <div className="list"><div>Loading ability scores...</div></div>;
    }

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
