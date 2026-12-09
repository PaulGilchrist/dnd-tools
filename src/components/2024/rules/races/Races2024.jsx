import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { use2024Races } from '../../../../data/dataService';
import { scrollIntoView } from '../../../../data/utils';
import { LOCAL_STORAGE_KEYS, getVersionedStorageKey, getLocalStorageItem, setLocalStorageItem } from '../../../../utils/localStorage';
import { slugifyRaceName } from '../../../../utils/raceUtils';
import RaceItem2024 from './RaceItem2024';

// 2024-only page: derive the versioned filter key from the BASE key using the
// same convention as the unified lanes (e.g. components/rules/Races.jsx).
// LOCAL_STORAGE_KEYS.RACES_FILTER_2024 does not exist, so the old code read and
// wrote the literal localStorage key "undefined" — colliding with the other
// 2024-only pages on that one key.
const RACES_FILTER_KEY = getVersionedStorageKey(LOCAL_STORAGE_KEYS.RACES_FILTER, '2024');

function Races2024() {
    const [searchParams, setSearchParams] = useSearchParams();

    // 2024 races have no `index`, so cards are keyed on the slugified name — the same slug
    // RaceItem2024 puts on the card.
    const shownCard = (searchParams.get('index') || '').replace(/[\s+]/g, '-').toLowerCase();

    // Scroll to shown card when it changes
    useEffect(() => {
        if (shownCard) {
            requestAnimationFrame(() => scrollIntoView(shownCard));
        }
    }, [shownCard]);

    // Initialize localStorage filter on mount
    useEffect(() => {
        const savedFilter = getLocalStorageItem(RACES_FILTER_KEY);
        if (!savedFilter) {
            setLocalStorageItem(RACES_FILTER_KEY, { category: 'All' });
        }
    }, []);

    // Fetch data
    const { data: racesData, loading: racesLoading } = use2024Races();

    const expandCard = (index, expanded) => {
        if (expanded) {
            setSearchParams({ index });
        } else {
            setSearchParams({});
        }
    };

    if (racesLoading) {
        return <div className="list"><div className="raceItem2024-loading">Loading 2024 races...</div></div>;
    }

    return (
        <div className="list">
            <div className="page-header">
                <h1 className="card-title">Races</h1>
                <div className="page-description">Choose a race for your character. Each race offers unique traits and abilities that reflect their culture, biology, and heritage.</div>
            </div>
            {racesData.map((race) => {
                const raceId = slugifyRaceName(race.name);
                return (
                    // No id on the wrapper: RaceItem2024 already puts the slug on the card, and two
                    // identical ids in one document is invalid HTML.
                    <div key={race.name}>
                        <RaceItem2024
                            race={race}
                            expand={shownCard === raceId}
                            onExpand={(expanded) => expandCard(raceId, expanded)}
                        />
                    </div>
                );
            })}
        </div>
    );
}

export default Races2024;
