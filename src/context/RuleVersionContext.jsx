import { createContext, useContext, useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { LOCAL_STORAGE_KEYS, getLocalStorageString, setLocalStorageString } from '../utils/localStorage';
import { restoreScrollAfterSettle } from '../utils/scrollRestore';

const RuleVersionContext = createContext(null);

// The only versions the app can render — mirrors ErrorBoundary's
// SUPPORTED_RULE_VERSIONS and the values the nav toggle writes. Garbage is
// gated at BOTH entry points: the lazy initializer below (fall back to '5e')
// and the storage-event listener (ignore the event) — adopting a garbage
// value would make useVersionedData throw into the ErrorBoundary.
const SUPPORTED_RULE_VERSIONS = ['5e', '2024'];

export function RuleVersionProvider({ children }) {
    const [ruleVersion, setRuleVersion] = useState(() => {
        const stored = getLocalStorageString(LOCAL_STORAGE_KEYS.RULE_VERSION);
        // Same SUPPORTED_RULE_VERSIONS gate as the storage listener below:
        // garbage in localStorage (manual edit, an older app build) must not
        // become the initial ruleVersion — useVersionedData would throw it
        // into the ErrorBoundary. Missing or unsupported → the '5e' default.
        if (SUPPORTED_RULE_VERSIONS.includes(stored)) return stored;
        // Unsupported values used to fall back SILENTLY (2026-12-13 QA
        // backlog): a user expecting 2024 got 5e on every reload with no
        // signal explaining why. Read-guard warn in the utils/localStorage.js
        // family — names the key AND the rejected value. WARN not ERROR: the
        // fallback is correct defensive behavior. Fires PER INITIALIZER READ
        // (a StrictMode double-render doubles it in dev — the documented
        // convention for this family). Deliberately NO boot repair write:
        // the corrupt key persists until the next real toggle writes through
        // (run-68-verified contract).
        if (stored != null) {
            const supported = SUPPORTED_RULE_VERSIONS.map((v) => `'${v}'`).join(' or ');
            console.warn(
                `localStorage key "${LOCAL_STORAGE_KEYS.RULE_VERSION}" does not hold a supported rule version (${supported}); ignoring stored value "${stored}" — using '5e'.`
            );
        }
        return '5e';
    });

    // Transient version-switch signal (2026-12-13 QA backlog): every REAL
    // version change records { from, to, via } here — `via` tags the
    // initiation path: 'nav' (this tab's own setter calls: nav buttons,
    // notice Switch buttons, LegacyRedirect) vs 'storage' (adopting another
    // tab's ruleVersion write). This provider sits ABOVE the keyed
    // ErrorBoundaryCatcher, so context state SURVIVES the routed subtree
    // remount and the freshly-mounted lane can read it during its render —
    // the spells lane's fresh-filter hint (FilterFreshStartNotice) consumes
    // it there. It deliberately OUTLIVES the remount: a cold first flip
    // fetches the new version's dataset before the lane's notice mounts, so
    // the signal must still be present when the notice decides. In-memory
    // only (never persisted — a reload never re-fires it). Re-firing is
    // gated lane-side and via-aware (filterFreshStartHint.js): a 'nav'
    // switch stays silent once the incoming version's filter key exists,
    // but a 'storage' ADOPTION decides by the pre-vs-post filter instead —
    // the toggling tab's save effect can seed the incoming key (often with
    // defaults) before this tab remounts, so its presence proves nothing
    // was lost here (run-66 backlog — the race-dependent-hint fix).
    const [versionSwitch, setVersionSwitch] = useState(null);

    // Version-toggle scroll restoration (run-34 QA): the keyed
    // ErrorBoundaryCatcher remount shrinks the document and the browser
    // clamps scrollY toward 0 before the new roster mounts, losing the
    // reading position. Capture window.scrollY BEFORE the state change (the
    // clamp happens with the remount commit) and restore it once the new
    // document settles (src/utils/scrollRestore.js). Every version change —
    // the nav toggle, the cross-tab storage sync, LegacyRedirect's auto-switch,
    // and the version-gated notices' Switch button — funnels through the
    // setter below, so one capture point covers all of them.
    const pendingScrollYRef = useRef(null);
    const cancelScrollRestoreRef = useRef(null);
    const lastRenderedVersionRef = useRef(ruleVersion);

    // `via` tags the initiation path for the lane's hint decision — 'nav'
    // (the default: this tab's own setter calls) vs 'storage' (the adoption
    // listener below). Only a REAL version change records the switch signal —
    // a same-version click is a no-op state write (no remount, nothing
    // dropped for the lane to explain).
    const setVersionCapturingScroll = useCallback((newVersion, via = 'nav') => {
        // A rapid second toggle supersedes an in-flight restore before the
        // new capture lands (the old loop still holds the old target).
        cancelScrollRestoreRef.current?.();
        if (lastRenderedVersionRef.current !== newVersion) {
            setVersionSwitch({ from: lastRenderedVersionRef.current, to: newVersion, via });
        }
        pendingScrollYRef.current = window.scrollY;
        setRuleVersion(newVersion);
    }, []);

    const updateRuleVersion = useCallback((newVersion) => {
        setVersionCapturingScroll(newVersion);
        setLocalStorageString(LOCAL_STORAGE_KEYS.RULE_VERSION, newVersion);
    }, [setVersionCapturingScroll]);

    // Cross-tab sync for ruleVersion ONLY: another tab's toggle fires a
    // storage event HERE (storage events never fire in the writing tab).
    // Adopt the written value through the raw state setter — never persist
    // it back, or every adoption would re-broadcast to the other tabs.
    // Events for any other key (bookmarks, filters, known lists…) are
    // deliberate no-ops: those stay last-writer-wins by design.
    useEffect(() => {
        const onStorage = (event) => {
            if (event.key !== LOCAL_STORAGE_KEYS.RULE_VERSION) return;
            if (!SUPPORTED_RULE_VERSIONS.includes(event.newValue)) return;
            // Tag the signal 'storage' — the spells hint's ADOPTION path
            // decides by the pre-vs-post filter, never by the incoming key's
            // presence (the writing tab's save effect can seed it before this
            // tab's remount initializer runs — the run-66 race).
            setVersionCapturingScroll(event.newValue, 'storage');
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, [setVersionCapturingScroll]);

    // Consume the captured scroll position when the version actually swaps.
    // The ref gate skips the mount render (StrictMode double-effect included)
    // — only a real version change restores.
    useEffect(() => {
        if (lastRenderedVersionRef.current === ruleVersion) {
            return;
        }
        lastRenderedVersionRef.current = ruleVersion;

        const capturedY = pendingScrollYRef.current;
        pendingScrollYRef.current = null;
        // Toggle at the top of the page: there is no reading position to keep.
        if (capturedY === null || capturedY <= 0) {
            return;
        }
        // Deep-link precedence (?index=): the lane's own scroll effect re-fires
        // on the remount and owns the landing — restoring the pre-toggle
        // position here would fight it, so the lane wins whenever both could
        // fire (run-34 QA acceptance criterion 4).
        if (new URLSearchParams(window.location.search).has('index')) {
            return;
        }
        const cancel = restoreScrollAfterSettle(capturedY);
        cancelScrollRestoreRef.current = cancel;
        return cancel;
    }, [ruleVersion]);

    const contextValue = useMemo(
        () => ({ ruleVersion, setRuleVersion: updateRuleVersion, versionSwitch }),
        [ruleVersion, updateRuleVersion, versionSwitch]
    );

    return (
        <RuleVersionContext.Provider value={contextValue}>
            {children}
        </RuleVersionContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRuleVersion() {
    const context = useContext(RuleVersionContext);
    if (!context) {
        throw new Error('useRuleVersion must be used within a RuleVersionProvider');
    }
    return context;
}
