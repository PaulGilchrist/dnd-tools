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
        return SUPPORTED_RULE_VERSIONS.includes(stored) ? stored : '5e';
    });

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

    const setVersionCapturingScroll = useCallback((newVersion) => {
        // A rapid second toggle supersedes an in-flight restore before the
        // new capture lands (the old loop still holds the old target).
        cancelScrollRestoreRef.current?.();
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
            setVersionCapturingScroll(event.newValue);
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

    const contextValue = useMemo(() => ({ ruleVersion, setRuleVersion: updateRuleVersion }), [ruleVersion, updateRuleVersion]);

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
