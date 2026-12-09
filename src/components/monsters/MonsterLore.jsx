import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { scrollIntoView } from '../../data/utils';
import { LOCAL_STORAGE_KEYS, getLocalStorageItem, setLocalStorageItem } from '../../utils/localStorage';
import { renderHtmlContent } from '../../utils/htmlUtils';
import { useMonsters, useMonsterTypes, useMonsterSubtypes } from '../../data/dataService';
import { groupSubtypesByType, normalizeType } from '../../utils/monsterGrouping';
import Monster2024 from '../2024/monsters/Monster2024';
import SubtypeCard from '../2024/monsters/SubtypeCard';

// ─── Helper component (extracted to reduce MonsterLore function line count) ───

function TypeGroupCard2024({ typeGroup, shownSubtype, showSubtype, shownCard, shownMonster, expandCard, expandMonsterCard }) {
    return (
        <div className={`outer card w-100 ${shownSubtype === typeGroup.type ? 'active' : ''}`} id={typeGroup.type}>
            <div className="card-header clickable" onClick={() => showSubtype(typeGroup.type)}>
                <div className="card-title">{typeGroup.name}</div>
            </div>
            {shownSubtype === typeGroup.type && (
                <div className="card-body">
                    <div dangerouslySetInnerHTML={renderHtmlContent(typeGroup.description || '')} />
                    <br />
                    {typeGroup.trait_modifiers && typeGroup.trait_modifiers.length > 0 && (
                        <>
                            <h6>Trait Modifiers</h6>
                            <ul>
                                {typeGroup.trait_modifiers.map((modifier) => (
                                    <li key={modifier}>{modifier}</li>
                                ))}
                            </ul>
                        </>
                    )}
                    <br />
                    <h5>Subtypes</h5>
                    {typeGroup.subtypes
                        .sort((a, b) => a.name.localeCompare(b.name))
                        .map(subtype => (
                            <SubtypeCard key={subtype.index} subtype={subtype}
                                shownCard={shownCard} shownMonster={shownMonster}
                                expandCard={expandCard} expandMonsterCard={expandMonsterCard} />
                        ))}
                    {typeGroup.monstersWithoutSubtype && typeGroup.monstersWithoutSubtype.length > 0 && (
                        <>
                            <br />
                            <h5>Monsters without Subtype</h5>
                            {typeGroup.monstersWithoutSubtype.map(monster => (
                                <div className="inner-list" key={monster.index}>
                                    <Monster2024 monster={monster} expand={shownMonster === monster.index}
                                        onExpand={(expanded) => expandMonsterCard(monster.index, expanded)} cardType="inner" />
                                </div>
                            ))}
                        </>
                    )}
                    {typeGroup.book && typeGroup.page && (
                        <div className="card-footer">{typeGroup.book} (page {typeGroup.page})</div>
                    )}
                </div>
            )}
        </div>
    );
}

function MonsterLore() {
    const [monsters, setMonsters] = useState([]);
    const [monsterSubtypes, setMonsterSubtypes] = useState([]);
    const [shownCard, setShownCard] = useState('');
    const [shownSubtype, setShownSubtype] = useState('');
    const [shownMonster, setShownMonster] = useState('');
    const [searchParams, setSearchParams] = useSearchParams();

    // Fetch consolidated data
    const { data: monstersData, loading: monstersLoading } = useMonsters();
    const { data: monsterTypesData, loading: subtypeLoading } = useMonsterTypes();
    const { data: subtypesData, loading: subtypesLoading } = useMonsterSubtypes();

    // Derive URL index at render time (normalize spaces to hyphens to match subtype indices)
    const urlIndex = (searchParams.get('index') || '').replace(/[\s+]/g, '-');

    const expandCard = (index, expanded) => {
        if (expanded) { setShownCard(index); setShownMonster(''); scrollIntoView(index); }
        else { setShownCard(''); }
    };

    const expandMonsterCard = (index, expanded) => {
        if (expanded) { setShownMonster(index); scrollIntoView(index); }
        else { setShownMonster(''); }
    };

    const showSubtype = useCallback((index, updateUrl = true) => {
        if (shownSubtype === index) {
            setShownSubtype('');
            if (updateUrl) setSearchParams({});
        } else {
            setShownSubtype(index);
            scrollIntoView(index);
            if (updateUrl) setSearchParams({ index });
        }
    }, [shownSubtype, setSearchParams]);

    useEffect(() => {
        if (monstersData && monstersData.length > 0) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setMonsters(monstersData);
        }

        if (subtypesData) setMonsterSubtypes(subtypesData);

        // Deep link: expand the group/subtype/monster referenced by ?index= and scroll to it.
        // The URL may carry a data index ('dragon') or the title-case display name the app
        // writes on click ('Dragon') — normalize both sides before matching, then store the
        // keys the render compares on (typeGroup.type / subtype.index / monster.index).
        if (urlIndex) {
            if (monstersData?.length > 0 && monsterTypesData && subtypesData) {
                const normalizedIndex = normalizeType(urlIndex);
                const typeGroups = groupSubtypesByType(subtypesData, monstersData, monsterTypesData);
                for (const typeGroup of typeGroups) {
                    if (normalizeType(typeGroup.type) === normalizedIndex) {
                        setShownSubtype(typeGroup.type);
                        scrollIntoView(typeGroup.type);
                        break;
                    }
                    const foundSubtype = typeGroup.subtypes.find(subtype =>
                        normalizeType(subtype.index) === normalizedIndex ||
                        normalizeType(subtype.name) === normalizedIndex);
                    if (foundSubtype) {
                        setShownSubtype(typeGroup.type);
                        setShownCard(foundSubtype.index);
                        scrollIntoView(foundSubtype.index);
                        break;
                    }
                    const groupMonsters = [
                        ...typeGroup.subtypes.flatMap(subtype => subtype.monsters),
                        ...typeGroup.monstersWithoutSubtype
                    ];
                    const foundMonster = groupMonsters.find(monster =>
                        normalizeType(monster.index) === normalizedIndex);
                    if (foundMonster) {
                        setShownSubtype(typeGroup.type);
                        const parentSubtype = typeGroup.subtypes.find(subtype =>
                            subtype.monsters.some(monster => monster.index === foundMonster.index));
                        if (parentSubtype) setShownCard(parentSubtype.index);
                        setShownMonster(foundMonster.index);
                        scrollIntoView(foundMonster.index);
                        break;
                    }
                }
            }
        } else if (monstersData && monstersData.length > 0) {
            // Set search filters from localStorage - default to "All" when no saved data
            const savedFilter = getLocalStorageItem(LOCAL_STORAGE_KEYS.MONSTER_LORE_FILTER);
            if (!savedFilter) {
                const defaultFilter = { category: 'All' };
                setLocalStorageItem(LOCAL_STORAGE_KEYS.MONSTER_LORE_FILTER, defaultFilter);
            }
        }
    }, [monstersData, monsterTypesData, subtypesData, urlIndex]);

    // Loading check: wait for monsters, types, and subtypes
    const isLoading = monstersLoading || subtypeLoading || subtypesLoading;
    if (isLoading) return <div className="list"><div className="hidden">Loading monster lore...</div></div>;

    // Grouped structure (Type -> Subtypes -> Monsters)
    const typeGroups = groupSubtypesByType(monsterSubtypes, monsters, monsterTypesData);
    return (
        <>
            {typeGroups.map((typeGroup) => (
                <div className="list" key={typeGroup.type}>
                    <TypeGroupCard2024 typeGroup={typeGroup} shownSubtype={shownSubtype}
                        showSubtype={showSubtype} shownCard={shownCard} shownMonster={shownMonster}
                        expandCard={expandCard} expandMonsterCard={expandMonsterCard} />
                </div>
            ))}
        </>
    );
}

export default MonsterLore;
