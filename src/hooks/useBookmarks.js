import { useCallback, useEffect, useRef, useState } from 'react';
import { getLocalStorageList, setLocalStorageItem } from '../utils/localStorage';

/**
 * Bookmark (favourite) management for a list of entities keyed by index,
 * persisted to localStorage (Plan 03, item 6).
 * @param {string} storageKey - key holding an array of bookmarked indices
 * @returns {{bookmarked: string[], toggle: (index: string, isBookmarked: boolean) => void, isBookmarked: (index: string) => boolean}}
 */
export function useBookmarks(storageKey) {
    const [bookmarked, setBookmarked] = useState(() => getLocalStorageList(storageKey));

    // Update the list when the storage key changes (same key-change reload
    // pattern as MonsterCard's expandRef) — e.g. a rule version toggle swaps
    // spellsBookmarked <-> spellsBookmarked2024. Without this, the previous
    // key's list stays in state and the next toggle writes it across into the
    // newly-active key.
    const storageKeyRef = useRef(storageKey);

    useEffect(() => {
        if (storageKey !== storageKeyRef.current) {
            storageKeyRef.current = storageKey;
            setBookmarked(getLocalStorageList(storageKey));
        }
    }, [storageKey]);

    const toggle = useCallback((index, isBookmarked) => {
        setBookmarked((prev) => {
            const next = isBookmarked
                ? (prev.includes(index) ? prev : [...prev, index])
                : prev.filter((i) => i !== index);
            setLocalStorageItem(storageKey, next);
            return next;
        });
    }, [storageKey]);

    const isBookmarked = useCallback((index) => bookmarked.includes(index), [bookmarked]);

    return { bookmarked, toggle, isBookmarked };
}