import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { LOCAL_STORAGE_KEYS, getLocalStorageString, setLocalStorageString } from '../utils/localStorage';

const ThemeContext = createContext(null);

// Resolve the initial theme. A `?theme=` URL param (carried over when
// dnd-campaign-suite opens dnd-tools in a new tab) wins, then the persisted
// choice, then dark. Mirrors dnd-campaign-suite's `data-theme` model.
function resolveInitialTheme() {
    try {
        const param = new URLSearchParams(window.location.search).get('theme');
        if (param === 'light' || param === 'dark') {
            return param;
        }
    } catch {
        /* non-browser env (tests) — fall through to stored value */
    }
    const stored = getLocalStorageString(LOCAL_STORAGE_KEYS.THEME);
    return stored === 'light' ? 'light' : 'dark';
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