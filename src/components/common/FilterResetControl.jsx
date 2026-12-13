import './FilterResetControl.css';
import { isDefaultFilter } from '../../utils/filterDefaults';

/**
 * In-form "Reset filters" control for the filter lanes (spells, monsters,
 * magic-items, equipment) — the results-present twin of EmptyFilterState's
 * Reset button (2026-12-13 QA backlog: a non-default filter that still
 * matches results had no reset affordance outside the zero-match state, so
 * every field had to be cleared manually). Renders ONLY when the filter is
 * NON-DEFAULT and the roster shows results: at defaults the form gains zero
 * noise, and on a zero-match the EmptyFilterState carries the SOLE affordance
 * (one reset per screen — the hasResults gate is what prevents the
 * duplication). onReset must be the lane's EXISTING canonical reset handler
 * (the same one EmptyFilterState's button calls), so persistence, URL-param
 * stripping, and expansion semantics are identical on both paths.
 *
 * Rendered as a child INSIDE each lane's .filter-form (the forms render
 * {children}); see FilterResetControl.css for the grid placement.
 *
 * @param {object} filter - the lane's active filter state
 * @param {object} defaults - the lane's canonical default filter
 * @param {boolean} hasResults - whether the lane's filtered roster is non-empty
 * @param {function} onReset - the lane's canonical-defaults reset handler
 */
function FilterResetControl({ filter, defaults, hasResults, onReset }) {
    if (isDefaultFilter(filter, defaults) || !hasResults) {
        return null;
    }
    return (
        <button
            type="button"
            className="btn btn-sm btn-outline-primary no-print filter-reset-control"
            data-testid="filter-reset-control"
            onClick={onReset}
        >
            <i className="fa-solid fa-rotate-left" aria-hidden="true"></i> Reset filters
        </button>
    );
}

export default FilterResetControl;