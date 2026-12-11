import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { LOCAL_STORAGE_KEYS, getLocalStorageString, setLocalStorageString } from '../utils/localStorage';
import { resolveTheme } from '../utils/theme';

const ThemeContext = createContext(null);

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

    // The initial theme was resolved from the URL param above; consume it now
    // so it cannot re-apply on reload after the user toggles.
    useEffect(() => {
        consumeThemeParam();
    }, []);

    // Paint the attribute and persist on every change (covers both the initial
    // carry-over/stored value and later toggles).
    useEffect(() => {
        document.body.setAttribute('data-theme', theme);
        setLocalStorageString(LOCAL_STORAGE_KEYS.THEME, theme);
    }, [theme]);

    const toggleTheme = useCallback(() => {
        setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
    }, []);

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