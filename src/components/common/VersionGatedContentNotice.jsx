import './VersionGatedContentNotice.css';

/**
 * Version-gated deep-link notice: the ?index= target exists in the lane's
 * data for the OTHER rule version but is gated out of the active version, so
 * no card can render (previously a silent no-op). The filter-reset
 * DeepLinkHiddenNotice cannot uncover a version-gated target — its Reveal
 * only resets user filters — so this notice offers a rule-version switch
 * instead, driven through the same RuleVersionContext setter the nav toggle
 * uses. Wording pattern: Only2024ContentNotice.
 *
 * @param {string} targetName - Display name of the gated deep-link target
 * @param {string} contentVersion - Version the content belongs to ('5e'|'2024')
 * @param {string} currentVersion - Active rule version that gates it out
 * @param {Function} onSwitchVersion - Click handler that switches the version
 */
function VersionGatedContentNotice({ targetName, contentVersion, currentVersion, onSwitchVersion }) {
    return (
        <div className="alert alert-warning version-gated-content-notice" role="status" data-testid="version-gated-content-notice">
            <i className="fa-solid fa-circle-info" aria-hidden="true"></i>
            <span className="version-gated-content-notice-text">
                <strong>{targetName}</strong> is from the <strong>{contentVersion} rules</strong>.
                {' '}The app is set to <strong>{currentVersion}</strong>, where this content is
                {' '}not available — switch the rule version to {contentVersion} to view it.
            </span>
            <button
                type="button"
                className="btn btn-sm btn-outline-primary version-gated-switch-button no-print"
                onClick={onSwitchVersion}
                data-testid="version-gated-switch"
            >
                <i className="fa-solid fa-arrows-rotate" aria-hidden="true"></i> Switch to {contentVersion}
            </button>
        </div>
        );
}

export default VersionGatedContentNotice;