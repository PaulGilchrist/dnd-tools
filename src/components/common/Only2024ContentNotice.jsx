import { useRuleVersion } from '../../context/RuleVersionContext';
import './Only2024ContentNotice.css';

/**
 * Version-mismatch notice for the 2024-only pages that stay reachable under 5e
 * (the nav hides their links, but deep links and history can still land here).
 * Alert-style pattern reference: DeepLinkHiddenNotice.
 *
 * The version is read from context on every render, so the banner tracks the
 * nav toggle live — no reload, no mount-time snapshot. Renders nothing when
 * the active rule version already matches the content. The switch button
 * mirrors VersionGatedContentNotice's affordance: these routes render under
 * either version, so switching just aligns the app with the content and
 * clears the banner (no reload; ?index= deep links re-expand through the
 * lane's own effect on the version-keyed remount).
 */
function Only2024ContentNotice() {
    const { ruleVersion, setRuleVersion } = useRuleVersion();

    if (ruleVersion !== '5e') return null;

    return (
        <div className="alert alert-warning only-2024-content-notice" role="status" data-testid="only-2024-content-notice">
            <i className="fa-solid fa-circle-info" aria-hidden="true"></i>
            <span className="only-2024-content-notice-text">
                This content is from the <strong>2024 rules</strong> and has no 5e equivalent.
                The app is currently set to <strong>5e</strong> — switch the rule version to 2024.
            </span>
            <button
                type="button"
                className="btn btn-sm btn-outline-primary only-2024-switch-button no-print"
                onClick={() => setRuleVersion('2024')}
                data-testid="only-2024-switch"
            >
                <i className="fa-solid fa-arrows-rotate" aria-hidden="true"></i> Switch to 2024
            </button>
        </div>
    );
}

export default Only2024ContentNotice;