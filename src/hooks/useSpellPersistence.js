import { useEffect, useRef, useState } from 'react';
import { LOCAL_STORAGE_KEYS, getLocalStorageList, setLocalStorageItem, getVersionedStorageKey } from '../utils/localStorage';

export function useSpellPersistence({ ruleVersion } = {}) {
    const version = ruleVersion || '5e';
    const knownKey = getVersionedStorageKey(LOCAL_STORAGE_KEYS.SPELLS_KNOWN, version);
    const preparedKey = getVersionedStorageKey(LOCAL_STORAGE_KEYS.SPELLS_PREPARED, version);

    const [knownSpells, setKnownSpells] = useState(() => getLocalStorageList(knownKey));
    const [preparedSpells, setPreparedSpells] = useState(() => getLocalStorageList(preparedKey));

    // Update the lists when the rule version changes the storage keys (same
    // key-change reload pattern as MonsterCard's expandRef). Without this,
    // toggling 5e <-> 2024 mid-session leaves the previous version's lists in
    // state and the next mutation writes them across into the newly-active
    // version's keys, destroying the stored list.
    const knownKeyRef = useRef(knownKey);
    const preparedKeyRef = useRef(preparedKey);

    useEffect(() => {
        if (knownKey !== knownKeyRef.current || preparedKey !== preparedKeyRef.current) {
            knownKeyRef.current = knownKey;
            preparedKeyRef.current = preparedKey;
            setKnownSpells(getLocalStorageList(knownKey));
            setPreparedSpells(getLocalStorageList(preparedKey));
        }
    }, [knownKey, preparedKey]);

    const saveKnown = (spellsList) => {
        const spellsKnown = spellsList
             .filter(spell => spell.known === true)
             .map(spell => spell.index);
        setLocalStorageItem(knownKey, spellsKnown);
        return spellsKnown;
    };

    const savePrepared = (spellsList) => {
        const spellsPrepared = spellsList
             .filter(spell => spell.prepared === true)
             .map(spell => spell.index);
        setLocalStorageItem(preparedKey, spellsPrepared);
        return spellsPrepared;
    };

    const updateKnown = (index, isKnown) => {
        let spellsKnown;
        if (isKnown) {
            spellsKnown = knownSpells.includes(index) ? knownSpells : [...knownSpells, index];
        } else {
            spellsKnown = knownSpells.filter(i => i !== index);
          }
        setKnownSpells(spellsKnown);
        setLocalStorageItem(knownKey, spellsKnown);
        return spellsKnown;
    };

    const updatePrepared = (index, isPrepared) => {
        let spellsPrepared;
        if (isPrepared) {
            spellsPrepared = preparedSpells.includes(index) ? preparedSpells : [...preparedSpells, index];
        } else {
            spellsPrepared = preparedSpells.filter(i => i !== index);
          }
        setPreparedSpells(spellsPrepared);
        setLocalStorageItem(preparedKey, spellsPrepared);
        return spellsPrepared;
    };

    const addKnown = (index) => {
        if (knownSpells.includes(index)) return;
        const spellsKnown = [...knownSpells, index];
        setKnownSpells(spellsKnown);
        setLocalStorageItem(knownKey, spellsKnown);
        return spellsKnown;
    };

    const removeKnown = (index) => {
        const spellsKnown = knownSpells.filter(i => i !== index);
        setKnownSpells(spellsKnown);
        setLocalStorageItem(knownKey, spellsKnown);
        return spellsKnown;
    };

    const addPrepared = (index) => {
        if (preparedSpells.includes(index)) return;
        const spellsPrepared = [...preparedSpells, index];
        setPreparedSpells(spellsPrepared);
        setLocalStorageItem(preparedKey, spellsPrepared);
        return spellsPrepared;
    };

    const removePrepared = (index) => {
        const spellsPrepared = preparedSpells.filter(i => i !== index);
        setPreparedSpells(spellsPrepared);
        setLocalStorageItem(preparedKey, spellsPrepared);
        return spellsPrepared;
    };

    return {
        knownSpells,
        preparedSpells,
        saveKnown,
        savePrepared,
        updateKnown,
        updatePrepared,
        addKnown,
        removeKnown,
        addPrepared,
        removePrepared
    };
}
