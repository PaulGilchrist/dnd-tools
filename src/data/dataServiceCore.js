import { dataCache, loadingPromises } from './dataServiceUtils.js';
// No per-key sorting here: the name banks are objects keyed by race/building rather than arrays
// of { name } entries, so there is no property to sort on. The Names UI sorts the keys instead.
// Fetch data with caching - never re-fetches once loaded or loading
export async function fetchAndCache(key, url) {
    // Return cached data if already loaded
    if (dataCache[key]) {
        return dataCache[key];
    }

    // Reuse existing in-flight request if loading
    if (loadingPromises[key]) {
        return loadingPromises[key];
    }

    // Create new fetch promise and cache it
    const promise = (async () => {
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const jsonData = await response.json();

            dataCache[key] = jsonData;
            return jsonData;
        } finally {
            // Clean up the promise reference after completion
            delete loadingPromises[key];
        }
    })();

    loadingPromises[key] = promise;
    return promise;
}
