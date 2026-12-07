import { dataCache, loadingPromises } from './dataServiceUtils.js';
// No per-key sorting here: every synced file is an array of { name } entries, so `sort()` covers it.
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
