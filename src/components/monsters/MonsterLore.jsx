import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { scrollIntoView } from '../../data/utils';
import { renderHtmlContent } from '../../utils/htmlUtils';
import { cardToggleProps } from '../../utils/cardToggleProps';
import { useMonsters, useMonsterTypes, useMonsterSubtypes } from '../../data/dataService';
import { groupSubtypesByType, normalizeType } from '../../utils/monsterGrouping';
import Monster2024 from '../2024/monsters/Monster2024';
import SubtypeCard from '../2024/monsters/SubtypeCard';
import StateMessage from '../common/StateMessage';

// ─── Helper component (extracted to reduce MonsterLore function line count) ───

function TypeGroupCard2024({ typeGroup, shownSubtype, showSubtype, shownCard, shownMonster, expandCard, expandMonsterCard }) {
    return (
        <div className={`outer card w-100 ${shownSubtype === typeGroup.type ? 'active' : ''}`} id={typeGroup.type}>
            {/* Shared keyboard-toggle contract (cardToggleProps) — whole-header variant. */}
            <div className="card-header clickable" {...cardToggleProps(shownSubtype === typeGroup.type, () => showSubtype(typeGroup.type))}>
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
                    {/* Citation policy (run1#44): merged 5e/2024 dataset — a page number cannot
                        be accurate for both versions, so the footer cites the BOOK NAME ONLY. */}
                    {typeGroup.book && (
                        <div className="card-footer">{typeGroup.book}</div>
                    )}
                </div>
            )}
        </div>
    );
}

function MonsterLore() {
    const [shownCard, setShownCard] = useState('');
    const [shownSubtype, setShownSubtype] = useState('');
    const [shownMonster, setShownMonster] = useState('');
    const [searchParams, setSearchParams] = useSearchParams();

    // Fetch consolidated data
    const { data: monstersData, loading: monstersLoading, error: monstersError, retry: retryMonsters } = useMonsters();
    const { data: monsterTypesData, loading: subtypeLoading, error: monsterTypesError, retry: retryMonsterTypes } = useMonsterTypes();
    const { data: subtypesData, loading: subtypesLoading, error: subtypesError, retry: retrySubtypes } = useMonsterSubtypes();

    // Derive URL index at render time (normalize spaces to hyphens to match subtype indices)
    const urlIndex = (searchParams.get('index') || '').replace(/[\s+]/g, '-');

    // Subtype-level expansion keeps ?index= in sync — same deepest-live-target
    // contract as the group-header (showSubtype) and monster (expandMonsterCard)
    // paths: expand writes { index } (the cold deep-link effect already resolves
    // subtype-granularity targets, so subtypes are first-class URL targets),
    // collapse clears it. Collapse also drops shownMonster — monster cards only
    // render inside an expanded subtype, so re-expanding must not resurrect the
    // stale monster from the dead subtree.
    const expandCard = (index, expanded) => {
        if (expanded) {
            setShownCard(index); setShownMonster(''); scrollIntoView(index);
            setSearchParams({ index });
        } else {
            setShownCard(''); setShownMonster('');
            setSearchParams({});
        }
    };

    // In-place monster expansion keeps ?index= in sync — sibling parity with
    // MonsterSearch.expandCard (expand writes { index }), so a reload
    // re-expands the CURRENTLY expanded monster instead of the stale deep-link
    // target. Collapse rewrites the URL to the deepest live target instead of
    // clearing outright: the monster's parent subtype stays expanded, so the
    // URL keeps pointing at it (the same lookup the deep-link effect's
    // parentSubtype logic uses) and a reload restores the open subtree.
    // Monsters without a subtype still clear.
    const expandMonsterCard = (index, expanded) => {
        if (expanded) { setShownMonster(index); scrollIntoView(index); setSearchParams({ index }); }
        else {
            setShownMonster('');
            const parentSubtype = (subtypesData || []).find(subtype => subtype.monsters?.includes(index));
            setSearchParams(parentSubtype ? { index: parentSubtype.index } : {});
        }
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
                        // eslint-disable-next-line react-hooks/set-state-in-effect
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
        }
    }, [monstersData, monsterTypesData, subtypesData, urlIndex]);

    // Loading check: wait for monsters, types, and subtypes
    const isLoading = monstersLoading || subtypeLoading || subtypesLoading;
    if (isLoading) return <div className="list"><div className="hidden">Loading monster lore...</div></div>;

    // A failed fetch of ANY of the three datasets is a lane-level failure —
    // the grouped render needs all three (groupSubtypesByType). Distinct error
    // state + retry action (same pattern as the filter lanes); previously this
    // lane rendered silently empty (heading only) on a failed fetch. Try again
    // re-runs all three retries — healthy ones resolve from the in-memory cache.
    const loreError = monstersError || monsterTypesError || subtypesError;
    if (loreError) {
        return (
            <div className="list">
                <StateMessage type="error" title="Could not load monster lore" message="Check your connection and try again.">
                    <button type="button" className="btn btn-sm btn-outline-primary no-print" onClick={() => { retryMonsters(); retryMonsterTypes(); retrySubtypes(); }}>
                        Try again
                    </button>
                </StateMessage>
            </div>
        );
    }

    // Grouped structure (Type -> Subtypes -> Monsters), derived in render straight
    // from the hook data — the same pure derivation the deep-link effect above uses.
    // (The former effect-copied state renders delayed the subtype-derived group by
    // one tick — a transient 13-group flash before the Ooze group appeared.) The
    // `|| []` fallbacks preserve the state copies' null-safety for not-loaded data.
    const typeGroups = groupSubtypesByType(subtypesData || [], monstersData || [], monsterTypesData || []);
    return (
        <>
            {/* Lane page heading — the rules-lane .page-header + h1.card-title
                pattern (Conditions.jsx): the lane's print/PDF title (print.css
                hides the navbar) and its on-screen top anchor. */}
            <div className="list">
                <div className="page-header">
                    <h1 className="card-title">Monster Lore</h1>
                </div>
            </div>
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
