import { useCallback, useState } from 'react';
import { getLocalStorageItem, setLocalStorageItem } from '../utils/localStorage';

/**
 * Bookmark (favourite) management for a list of entities keyed by index,
 * persisted to localStorage (Plan 03, item 6).
 * @param {string} storageKey - key holding an array of bookmarked indices
 * @returns {{bookmarked: string[], toggle: (index: string, isBookmarked: boolean) => void, isBookmarked: (index: string) => boolean}}
 */
export function useBookmarks(storageKey) {
    const [bookmarked, setBookmarked] = useState(() => getLocalStorageItem(storageKey) || []);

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