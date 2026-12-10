import './DeepLinkHiddenNotice.css';

/**
 * Notice for deep links (?index=) whose target exists in the lane's data but
 * is excluded by the lane's active filters — previously a silent no-op.
 * The reveal action is strictly user-initiated: filters are never reset or
 * relaxed on load, only when the user clicks the button.
 *
 * @param {string} targetName - Display name of the hidden deep-link target
 * @param {Function} onReveal - Click handler that reveals the target
 */
function DeepLinkHiddenNotice({ targetName, onReveal }) {
    return (
        <div className="alert alert-warning deep-link-hidden-notice" role="status" data-testid="deep-link-hidden-notice">
            <i className="fa-solid fa-eye-slash" aria-hidden="true"></i>
            <span className="deep-link-hidden-notice-text">
                <strong>{targetName}</strong> is hidden by your current filters. Revealing resets them.
            </span>
            <button
                type="button"
                className="btn btn-sm btn-outline-primary deep-link-hidden-notice-button no-print"
                onClick={onReveal}
                data-testid="deep-link-reveal"
            >
                <i className="fa-solid fa-eye" aria-hidden="true"></i> Reveal
            </button>
        </div>
    );
}

export default DeepLinkHiddenNotice;