import { useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useVersionedData } from '../../hooks/useVersionedData';
import { useRuleVersion } from '../../context/RuleVersionContext';
import { scrollIntoView } from '../../data/utils';
import { LOCAL_STORAGE_KEYS, getLocalStorageItem, setLocalStorageItem, getVersionedStorageKey } from '../../utils/localStorage';
import { slugify, normaliseIndexParam } from '../../utils/slug';
import { slugifyRaceName } from '../../utils/raceUtils';
import RaceItem from './RaceItem';
import RaceItem2024 from '../2024/rules/races/RaceItem2024';

function Races() {
    // Derive shownCard from URL params to avoid setState-in-effect. Both sides go through the
    // same slugify (mirrors Feats.jsx): 2024 races have no `index` field and key on the
    // slugified name, 5e races on their (already-lowercase) index — so raw string equality
    // made deep links case-sensitive and app-generated URLs fail to round-trip across a
    // rule-version toggle.
    const [searchParams, setSearchParams] = useSearchParams();
    const shownCard = normaliseIndexParam(searchParams.get('index') || '');
    const { ruleVersion } = useRuleVersion();

    // Fetch versioned data
    const { data: racesData, loading: racesLoading } = useVersionedData('races');

    // Scroll to card when URL index param is present and data is loaded
    useEffect(() => {
        if (racesData && racesData.length > 0 && shownCard) {
            // Compare slugs: the 2024 card id is slugifyRaceName(name), the 5e card id the index
            const race = racesData.find(r =>
                ruleVersion === '2024' ? slugifyRaceName(r.name) === shownCard : slugify(r.index) === shownCard
            );
            if (race) {
                scrollIntoView(shownCard);
            }
        }
    }, [racesData, shownCard, ruleVersion]);

    // Initialize filter in localStorage if not already set
    useEffect(() => {
        if (racesData && racesData.length > 0) {
            const storageKey = getVersionedStorageKey(LOCAL_STORAGE_KEYS.RACES_FILTER, ruleVersion);
            if (!getLocalStorageItem(storageKey)) {
                setLocalStorageItem(storageKey, { category: 'All' });
            }
        }
    }, [racesData, ruleVersion]);

    // Derive the unique key field for each race based on version
    const getRaceKey = useCallback((race) => {
        return ruleVersion === '2024' ? race.name : race.index;
    }, [ruleVersion]);

    const expandCard = useCallback((key, expanded) => {
        if (expanded) {
            setSearchParams({ index: key });
            scrollIntoView(key);
        } else {
            setSearchParams({});
        }
    }, [setSearchParams]);

    if (racesLoading) {
        return <div className="list"><div>Loading races...</div></div>;
    }

    return (
        <div className="list">
            <div className="page-header">
                <h1 className="card-title">Races</h1>
                <div className="page-description">Choose a race for your character. Each race offers unique traits and abilities that reflect their culture, biology, and heritage.</div>
            </div>
            {racesData?.map((race) => {
                const key = getRaceKey(race);
                // The slug carried by the DOM card id and written to ?index= on expand — the same
                // value shownCard normalises to, so the URL round-trips across reloads and
                // version toggles (Feats.jsx pattern).
                const raceId = ruleVersion === '2024' ? slugifyRaceName(race.name) : slugify(race.index);
                return (
                    // Wrapper id: dropped under 5e — it was identical to RaceItem's card id
                    // (race.index), and two identical ids in one document is invalid HTML
                    // (d83b305 pattern; the card keeps the unique id). Kept under 2024, where
                    // the wrapper carries the RAW display name while the card carries the
                    // slugified name — different ids, no duplication, branch left untouched.
                    <div key={key} id={ruleVersion === '2024' ? key : undefined}>
                        {ruleVersion === '2024' ? (
                            <RaceItem2024
                                race={race}
                                expand={shownCard === raceId}
                                onExpand={(expanded) => expandCard(raceId, expanded)}
                            />
                        ) : (
                            <RaceItem
                                race={race}
                                expand={shownCard === raceId}
                                onExpand={(expanded) => expandCard(raceId, expanded)}
                            />
                        )}
                    </div>
                );
            })}
        </div>
    );
}

export default Races;
