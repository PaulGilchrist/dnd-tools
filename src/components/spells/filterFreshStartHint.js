// The version-switch fresh-filter hint's decision logic + timing, split from
// FilterFreshStartNotice.jsx so the duration constant is exportable without
// tripping react-refresh/only-export-components (the RuleVersionContext.jsx
// disable-comment precedent avoids a lint escape here instead).

import { LOCAL_STORAGE_KEYS, getVersionedStorageKey, getLocalStorageItem } from '../../utils/localStorage';
import { isDefaultSpellFilter } from '../../utils/spellFilterDefaults';

// Auto-dismiss delay for the transient hint — "a few seconds" per the
// 2026-12-13 QA backlog; exported so tests can advance fake timers past the
// exact window (fake-timer-friendly, no wall-clock assertions).
export const FILTER_FRESH_START_DISMISS_MS = 5000;

/**
 * Decide whether the freshly-mounted spells lane owes the user the transient
 * fresh-filter hint. Returns the OUTGOING version to name in the hint, or
 * null. All legs must hold (2026-12-13 QA backlog criteria):
 *   1. a version switch JUST happened INTO the active version — the context's
 *      transient signal (a cold load has none: the user didn't toggle, so
 *      nothing vanished mid-session);
 *   2. the active version's filter key is ABSENT — its first visit seeds
 *      defaults, clearing whatever the user had typed there;
 *   3. the MOUNTED filter IS the defaults — a URL filter param CARRIES the
 *      incoming filter across the flip (loadSpellFilter's URL branch wins
 *      over storage), so with one present nothing "started fresh" and the
 *      hint's claim would be false (bug-filter-fresh-start-hint-false-with-
 *      url-params);
 *   4. the outgoing version's key held a NON-DEFAULT filter — defaults-to-
 *      defaults loses nothing, and a saved filter loading means nothing was
 *      lost.
 * The outgoing filter is RETAINED under its own key and returns on
 * switch-back, so the hint must never claim otherwise (the caller's wording
 * contract). Storage is read-only here — the hint creates no keys.
 *
 * @param {{from: string, to: string}|null} versionSwitch - the context signal
 * @param {string} ruleVersion - the active (incoming) rule version
 * @param {Object} mountedFilter - the filter the mount actually loaded
 *   (loadSpellFilter's result — URL branch included)
 * @returns {string|null} the outgoing version, or null when no hint is owed
 */
export function versionSwitchFilterDrop(versionSwitch, ruleVersion, mountedFilter) {
    if (!versionSwitch || versionSwitch.to !== ruleVersion || versionSwitch.from === ruleVersion) {
        return null;
    }
    const activeKey = getVersionedStorageKey(LOCAL_STORAGE_KEYS.SPELL_FILTER, ruleVersion);
    if (getLocalStorageItem(activeKey)) {
        return null;
    }
    if (!isDefaultSpellFilter(mountedFilter)) {
        return null;
    }
    const outgoingKey = getVersionedStorageKey(LOCAL_STORAGE_KEYS.SPELL_FILTER, versionSwitch.from);
    const outgoingFilter = getLocalStorageItem(outgoingKey);
    if (!outgoingFilter || isDefaultSpellFilter(outgoingFilter)) {
        return null;
    }
    return versionSwitch.from;
}