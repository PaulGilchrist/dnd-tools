import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useRuleVersion } from '../../context/RuleVersionContext';

/**
 * Route redirect that preserves the incoming query string.
 * React Router's <Navigate to="…"> with a static string target silently
 * drops location.search, so legacy deep-link bookmarks such as
 * /2024/spells?index=fireball (src/App.jsx redirect routes) would land on
 * the unified lane with no target expanded.
 *
 * Version auto-switch: a redirect whose SOURCE pathname starts with
 * /2024/ carries the 2024 version intent in the URL itself, so the landing
 * lane adopts rule version 2024 through the shared useRuleVersion context
 * (whose setter persists the raw ruleVersion localStorage string — never
 * write that key directly). The root `/` redirect is version-agnostic and
 * must leave the version untouched. The switch runs in a mount effect:
 * <Navigate>'s own navigation effect (child effects run first) and this
 * update are dispatched in the SAME passive-effects flush, so React batches
 * them and the target lane mounts already on the 2024 roster — no
 * wrong-version flash, no lost write. Idempotent: re-setting '2024' under
 * 2024 is a no-op state write.
 */
function LegacyRedirect({ to }) {
    const location = useLocation();
    const { setRuleVersion } = useRuleVersion();

    useEffect(() => {
        if (location.pathname.startsWith('/2024/')) {
            setRuleVersion('2024');
        }
    }, [location.pathname, setRuleVersion]);

    return <Navigate to={{ pathname: to, search: location.search }} replace />;
}

export default LegacyRedirect;