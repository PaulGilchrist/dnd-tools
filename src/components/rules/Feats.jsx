import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useVersionedData } from '../../hooks/useVersionedData';
import { useVersionGatedDeepLinkTarget } from '../../hooks/useVersionGatedDeepLinkTarget';
import { useRuleVersion } from '../../context/RuleVersionContext';
import { scrollIntoView } from '../../data/utils';
import { LOCAL_STORAGE_KEYS, getVersionedStorageKey, getLocalStorageItem, setLocalStorageItem, sanitizeFilter } from '../../utils/localStorage';
import { slugify, normaliseIndexParam } from '../../utils/slug';
import Feat from './Feat';
import Feat2024 from '../2024/feats/Feat2024';
import Feat2024Filter from '../2024/feats/Feat2024Filter';
import VersionGatedContentNotice from '../common/VersionGatedContentNotice';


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
            const defaultFilter = { name: '', type: 'All', repeatable: 'All', minLevel: 0, abilityScore: 'All' };
            return sanitizeFilter(defaultFilter, savedFilter);
        }
        return { name: '', type: 'All', repeatable: 'All', minLevel: 0, abilityScore: 'All' };
    });

    // Scroll to shown card when it changes
    useEffect(() => {
        if (shownCard) {
            requestAnimationFrame(() => scrollIntoView(shownCard));
        }
    }, [shownCard]);

    // Seed localStorage filter for 2024 (guarded: only writes when nothing is saved yet)
    useEffect(() => {
        if (ruleVersion === '2024') {
            const savedFilter = getLocalStorageItem(filterKey);
            if (!savedFilter) {
                setLocalStorageItem(filterKey, filter);
            }
        }
    }, [ruleVersion, filter, filterKey]);

    // Fetch versioned data
    const { data: featsData, loading: featsLoading } = useVersionedData('feats');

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

    const expandCard = (key, expanded) => {
        if (expanded) {
            setSearchParams({ index: key });
        } else {
            setSearchParams({});
        }
    };

    const filterFeats = (feat) => {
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
    };

    if (featsLoading) {
        return <div className="list"><div>Loading feats...</div></div>;
    }

    const filteredFeats = featsData ? featsData.filter(filterFeats) : [];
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
                <div className="page-description">Feats are special features not tied to a character class. A feat represents a talent or an area of expertise that gives a character special capabilities. It embodies training, experience, and abilities beyond what a class provides. The sections below explain the parts of a feat and list a variety of feat options separated into categories. Your background gives you a feat, and at certain levels, your class gives you the Ability Score lmprovement feat or the choice of another feat for which you qualify. By whatever means you acquire a feat, you can take it only once unless its description says otherwise.</div>
            </div>
            {is2024 && (
                <Feat2024Filter
                    filter={filter}
                    onFilterChange={(newFilter) => {
                        setFilter(newFilter);
                        setLocalStorageItem(filterKey, newFilter);
                    }}
                />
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
