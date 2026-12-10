import { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react';
import { LOCAL_STORAGE_KEYS, getLocalStorageString, setLocalStorageString } from '../utils/localStorage';

const RuleVersionContext = createContext(null);

// The only versions the app can render — mirrors ErrorBoundary's
// SUPPORTED_RULE_VERSIONS and the values the nav toggle writes. A storage
// event carrying anything else is ignored: adopting a garbage value would
// make useVersionedData throw into the ErrorBoundary.
const SUPPORTED_RULE_VERSIONS = ['5e', '2024'];

export function RuleVersionProvider({ children }) {
    const [ruleVersion, setRuleVersion] = useState(() => {
        return getLocalStorageString(LOCAL_STORAGE_KEYS.RULE_VERSION) || '5e';
    });

    const updateRuleVersion = useCallback((newVersion) => {
        setRuleVersion(newVersion);
        setLocalStorageString(LOCAL_STORAGE_KEYS.RULE_VERSION, newVersion);
    }, []);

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
            setRuleVersion(event.newValue);
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, []);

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
