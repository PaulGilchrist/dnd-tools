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

export function ThemeProvider({ children }) {
    const [theme, setTheme] = useState(resolveInitialTheme);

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