import './StateMessage.css';

/**
 * Shared loading / empty / error state message (Plan 03, item 8).
 * @param {'loading'|'empty'|'error'} type - Variant (drives styling + role)
 * @param {string} title - Bold heading
 * @param {string} message - Supporting copy
 * @param {node} children - Optional action buttons
 */
function StateMessage({ type = 'empty', title, message, children }) {
    return (
        <div className={`state-message state-${type}`} role={type === 'error' ? 'alert' : 'status'}>
            {title && <div className="state-title">{title}</div>}
            {message && <div className="state-text">{message}</div>}
            {children}
        </div>
    );
}

export default StateMessage;