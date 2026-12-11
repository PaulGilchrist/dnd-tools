import StateMessage from './StateMessage';

/**
 * Filter-empty state for a lane whose filters genuinely exclude every item:
 * a subject-naming message + a "Reset filters" action that restores the
 * lane's default filter. Shared by the filter lanes (spells, monsters,
 * magic-items, equipment) so they all carry the same empty-state UX
 * (2026-12-10 empty-state-parity backlog). Renders ONLY for loaded data
 * with zero matches — a failed data fetch has its own error state
 * (bug-data-fetch-failure-silent-empty-state).
 *
 * @param {string} subject - Lane subject for the title (e.g. "spells", "magic items")
 * @param {function} onReset - Restores the lane's filter to its defaults
 * @param {string} [hint] - Optional lane-specific explanation line rendered
 *   between the message and the Reset button (spells passes one when the
 *   level range is inverted — 2026-12-11 backlog). Omitted by every other
 *   lane, which render exactly as before.
 */
function EmptyFilterState({ subject, onReset, hint }) {
    return (
        <StateMessage
            type="empty"
            title={`No ${subject} match your filters`}
            message="Try broadening your search or resetting the filters."
        >
            {hint && <div className="state-text">{hint}</div>}
            <button type="button" className="btn btn-sm btn-outline-primary no-print" onClick={onReset}>
                <i className="fa-solid fa-rotate-left" aria-hidden="true"></i> Reset filters
            </button>
        </StateMessage>
    );
}

export default EmptyFilterState;