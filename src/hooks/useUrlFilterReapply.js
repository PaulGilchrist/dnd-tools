import { useEffect, useRef } from 'react';

// Back/Forward onto a filter-param URL re-applies that filter — extracted
// from the spells-private hook (bug-spells-url-filter-params-not-reapplied-
// on-back, acc4acc) and generalized for the sibling lanes (monsters/search,
// magic-items, equipment): their URL-param filter load was mount-only (the
// useState initializers in useMonsterFilter / MagicItems / EquipmentItems),
// so Back onto a param-carrying entry left the address bar asserting a
// filter the UI visibly ignored until a manual reload (2026-12-12 run-53
// backlog). The mount initializer path stays intact — this hook only re-runs
// the lane's SAME URL-precedence load on location change.
//
// Contract per consumer (the four filter lanes):
//   - hasFilterParams gate: param-less locations are inert (the typed-filter
//     path never carries URL params);
//   - same-filter divergence guard: the lanes' ?index= writers
//     (cardIndexParams merge/strip) re-fire this effect on every card
//     expand/collapse, and the loader's URL branch wins — so a location
//     whose derived filter EQUALS the last URL-derived load's carries
//     nothing new to apply (only ?index= moved). Re-applying it would
//     re-derive the stale URL filter and stomp a typed refinement made
//     since (bug-url-filter-reapply-stomps-typed-refinements: a plain card
//     click silently discarded the typed state + persisted key and hid the
//     clicked card). A param-less location RESETS the guard, so returning
//     onto a param entry later (Reset's Back target) still re-applies —
//     the Back/Forward re-apply contract is preserved;
//   - loadFilter(filterKey, searchParams): the lane's mount loader — URL
//     takes precedence over storage, then defaults, boundary clamps included
//     (loadSpellFilter / loadMonsterFilter / loadMagicItemsFilter /
//     loadEquipmentFilter);
//   - field-wise String-equality bail-out (functional updater): idempotent —
//     a matching filter bails, so a mount load, a StrictMode re-run, or a
//     re-apply-then-noop causes no state/storage churn.
// searchParams is useMemo'd on location.search in the installed
// react-router 7.18.7 dist — safe as an effect dep. The remaining params are
// passed in because exhaustive-deps cannot prove their stability; every lane
// supplies stable module-level references, so the effect fires only on real
// filterKey/searchParams changes.

// Field-wise String-equality compare over the defaults' key set — shared by
// the functional updater's bail-out and the same-filter divergence guard.
function sameFilter(a, b, defaults) {
    return Object.keys(defaults).every((key) => String(a[key]) === String(b[key]));
}

/**
 * Re-apply a lane's URL filter params when the location's search changes.
 *
 * @param {Object} options
 * @param {string} options.filterKey - the lane's filter storage key (version-
 *   aware for spells), passed through to the loader
 * @param {URLSearchParams} options.searchParams - the lane's router search params
 * @param {Function} options.setFilter - the lane's filter state setter
 * @param {Function} options.hasFilterParams - the lane's filter-param presence
 *   check (its *FilterUrl module)
 * @param {Function} options.loadFilter - the lane's URL-precedence loader,
 *   (filterKey, searchParams) => filter
 * @param {Object} options.defaults - the lane's default filter (the bail-out's
 *   field set)
 */
export function useUrlFilterReapply({ filterKey, searchParams, setFilter, hasFilterParams, loadFilter, defaults }) {
    // The filter the LAST URL-derived load produced (null while the location
    // carries no filter params). See the same-filter divergence guard in the
    // contract comment above.
    const lastLoadedFilterRef = useRef(null);

    useEffect(() => {
        if (!hasFilterParams(searchParams)) {
            lastLoadedFilterRef.current = null;
            return;
        }
        const next = loadFilter(filterKey, searchParams);
        if (lastLoadedFilterRef.current && sameFilter(lastLoadedFilterRef.current, next, defaults)) {
            return;
        }
        lastLoadedFilterRef.current = next;
        setFilter((prev) => (sameFilter(prev, next, defaults) ? prev : next));
    }, [filterKey, searchParams, setFilter, hasFilterParams, loadFilter, defaults]);
}
