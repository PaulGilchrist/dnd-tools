import { Navigate, useLocation } from 'react-router-dom';

/**
 * Route redirect that preserves the incoming query string.
 * React Router's <Navigate to="…"> with a static string target silently
 * drops location.search, so legacy deep-link bookmarks such as
 * /2024/spells?index=fireball (src/App.jsx redirect routes) would land on
 * the unified lane with no target expanded.
 */
function LegacyRedirect({ to }) {
    const location = useLocation();
    return <Navigate to={{ pathname: to, search: location.search }} replace />;
}

export default LegacyRedirect;