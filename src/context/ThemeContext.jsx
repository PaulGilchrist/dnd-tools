import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { LOCAL_STORAGE_KEYS, getLocalStorageString, setLocalStorageString } from '../utils/localStorage';
import { resolveTheme } from '../utils/theme';

const ThemeContext = createContext(null);

// The only themes the app can render — the RAW-string vocabulary resolveTheme
// gates on (strict 'light'/'dark'; the `theme` key is never JSON.parse'd, same
// RAW-string class as ruleVersion). A storage event carrying anything else is
// ignored: adopting garbage would paint a theme face that doesn't exist
// (mirrors RuleVersionContext's SUPPORTED_RULE_VERSIONS guard).
const SUPPORTED_THEMES = ['light', 'dark'];

// Resolve the initial theme — the contract is single-sourced in utils/theme.js
// (a `?theme=` param wins, then the persisted RAW-string choice, then dark),
// which the index.html pre-paint boot script mirrors; see the sync comments on
// both sides and theme.test.js for the divergence lock.
function resolveInitialTheme() {
    let search = '';
    try {
        search = window.location.search;
    } catch {
        /* non-browser env (tests) — fall through to stored value */
    }
    return resolveTheme(search, getLocalStorageString(LOCAL_STORAGE_KEYS.THEME));
}

// Consume the one-shot `?theme=` param: strip it from the URL (deleting ONLY
// that key, so other params like `?index=` survive) so a reload can't
// re-apply it and silently revert the user's theme toggle. Uses
// history.replaceState with the EXISTING history state so React Router's
// internal position entry (usr/idx) stays intact — the router never reads
// `theme`, and its in-memory location keeps serving the `?index=` consumers.
// Idempotent: a second call (StrictMode double-effect) finds no param.
function consumeThemeParam() {
    try {
        const params = new URLSearchParams(window.location.search);
        if (!params.has('theme')) return;
        params.delete('theme');
        const query = params.toString();
        const search = query ? `?${query}` : '';
        window.history.replaceState(
            window.history.state,
            '',
            `${window.location.pathname}${search}${window.location.hash}`
        );
    } catch {
        /* non-browser env (tests) — nothing to consume */
    }
}

export function ThemeProvider({ children }) {
    const [theme, setTheme] = useState(resolveInitialTheme);

    // Capture the resolved initial theme ONCE for the mount-only write below:
    // a state value that never updates, so that effect runs exactly once and
    // later toggles/adoption never rewrite the key through this path.
    const [initialTheme] = useState(theme);

    // The initial theme was resolved from the URL param above; consume it now
    // so it cannot re-apply on reload after the user toggles.
    useEffect(() => {
        consumeThemeParam();
    }, []);

    // Persist the RESOLVED theme on mount — every lane visit rewrites the key
    // (the boot/resolve self-heal contract; param normalization and the garbage
    // fallback converge here). Deliberately mount-only: later writes flow
    // through toggleTheme, so the cross-tab adoption below can change state
    // WITHOUT persisting back.
    useEffect(() => {
        setLocalStorageString(LOCAL_STORAGE_KEYS.THEME, initialTheme);
    }, [initialTheme]);

    // Paint the attribute on every change — the initial carry-over/stored
    // value, user toggles, and cross-tab adoption all funnel through here.
    useEffect(() => {
        document.body.setAttribute('data-theme', theme);
    }, [theme]);

    // Cross-tab sync for theme ONLY (run 45 QA): another tab's toggle fires a
    // storage event HERE (storage events never fire in the writing tab). Adopt
    // the written value through the RAW state setter — never persist it back,
    // or every adoption would re-broadcast to the other tabs. Events for any
    // other key (filters, bookmarks, known lists…) are deliberate no-ops:
    // those stay last-writer-wins by design. Mirrors RuleVersionContext.
    useEffect(() => {
        const onStorage = (event) => {
            if (event.key !== LOCAL_STORAGE_KEYS.THEME) return;
            if (!SUPPORTED_THEMES.includes(event.newValue)) return;
            setTheme(event.newValue);
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, []);

    const toggleTheme = useCallback(() => {
        const nextTheme = theme === 'dark' ? 'light' : 'dark';
        setTheme(nextTheme);
        setLocalStorageString(LOCAL_STORAGE_KEYS.THEME, nextTheme);
    }, [theme]);

    const contextValue = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme]);

    return (
        <ThemeContext.Provider value={contextValue}>
            {children}
        </ThemeContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
}