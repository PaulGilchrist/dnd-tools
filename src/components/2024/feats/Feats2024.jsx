import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { use2024Feats } from '../../../data/dataService';
import Feat2024 from './Feat2024';
import Feat2024Filter from './Feat2024Filter';
import { LOCAL_STORAGE_KEYS, getVersionedStorageKey, getLocalStorageItem, setLocalStorageItem, sanitizeFilter } from '../../../utils/localStorage';
import { scrollIntoView } from '../../../data/utils';

// 2024-only page: derive the versioned filter key from the BASE key using the
// same convention as the unified lanes (e.g. components/spells/Spells.jsx).
// LOCAL_STORAGE_KEYS.FEAT_FILTER_2024 does not exist, so the old code read and
// wrote the literal localStorage key "undefined" — colliding with the other
// 2024-only pages on that one key.
const FEAT_FILTER_KEY = getVersionedStorageKey(LOCAL_STORAGE_KEYS.FEAT_FILTER, '2024');

function Feats2024() {
    const [filter, setFilter] = useState(() => {
        const savedFilter = getLocalStorageItem(FEAT_FILTER_KEY);
        if (savedFilter) {
            const featDefaultFilter = { name: '', type: 'All', repeatable: 'All', minLevel: 0, abilityScore: 'All' };
            return sanitizeFilter(featDefaultFilter, savedFilter);
        }
        return {
            name: '',
            type: 'All',
            repeatable: 'All',
            minLevel: 0,
            abilityScore: 'All'
        };
    });
    const [searchParams, setSearchParams] = useSearchParams();

    // Derive shownCard from URL params (normalize spaces to hyphens to match card indices)
    const shownCard = (searchParams.get('index') || '').replace(/[\s+]/g, '-');

    // Scroll to shown card when it changes
    useEffect(() => {
        if (shownCard) {
            requestAnimationFrame(() => scrollIntoView(shownCard));
        }
    }, [shownCard]);

    // Seed localStorage filter (guarded: only writes when nothing is saved yet)
    useEffect(() => {
        const savedFilter = getLocalStorageItem(FEAT_FILTER_KEY);
        if (!savedFilter) {
            setLocalStorageItem(FEAT_FILTER_KEY, filter);
        }
    }, [filter]);

    // Fetch data
    const { data: featsData, loading: featsLoading } = use2024Feats();

    const expandCard = (index, expanded) => {
        if (expanded) {
            setSearchParams({ index });
        } else {
            setSearchParams({});
        }
    };

    const filterChanged = (newFilter) => {
        setLocalStorageItem(FEAT_FILTER_KEY, newFilter);
    };

    const filterFeats = (feat) => {
        // Name filter
        if (filter.name && !feat.name.toLowerCase().includes(filter.name.toLowerCase())) {
            return false;
        }

        // Type filter
        if (filter.type !== 'All' && feat.type !== filter.type) {
            return false;
        }

        // Repeatable filter
        if (filter.repeatable === 'Yes' && !feat.repeatable) {
            return false;
        }
        if (filter.repeatable === 'No' && feat.repeatable) {
            return false;
        }

        // Minimum level filter
        const minLevel = filter.minLevel || 0;
        if (feat.prerequisites?.level && feat.prerequisites.level < minLevel) {
            return false;
        }

        // Ability score filter
        if (filter.abilityScore !== 'All') {
            if (!feat.prerequisites?.ability_scores) {
                return false;
            }
            const hasAbility = feat.prerequisites.ability_scores.some(
                abs => abs.name === filter.abilityScore
            );
        // eslint-disable-next-line no-empty
            if (!hasAbility) {
        }
        }

        return true;
    };

    if (featsLoading) {
        return <div className="list"><div>Loading 2024 feats...</div></div>;
    }

    const filteredFeats = featsData ? featsData.filter(filterFeats) : [];

    return (
        <div className="feats-2024">
            <Feat2024Filter 
                filter={filter} 
                onFilterChange={(newFilter) => { 
                    setFilter(newFilter); 
                    filterChanged(newFilter); 
                }} 
            />
           
            {/* Feats List */}
            <div className="list">
                {filteredFeats.map((feat) => (
                    <div key={feat.name} id={feat.name}>
                        {filterFeats(feat) && (
                            <Feat2024
                                feat={feat}
                                expand={shownCard === feat.name}
                                onExpand={(expanded) => expandCard(feat.name, expanded)}
                            />
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}

export default Feats2024;
