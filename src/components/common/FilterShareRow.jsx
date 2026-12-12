import { useCopyLink } from '../../hooks/useCopyLink';
import './FilterShareRow.css';

/**
 * Common share-link row for the filter lanes (spells, monsters, magic-items,
 * equipment) — extracted from the spells lane's `.spell-share` row (Plan 03,
 * item 6) for share-affordance parity across the filter lanes (2026-12-12 run
 * 51 backlog). Renders the Copy-link button, the "Link copied" status, and
 * the manual-copy fallback (clipboard denied/unavailable) around the lane's
 * shareable URL.
 *
 * @param {object} filter - the lane's active filter state
 * @param {function} toParams - the lane's filter-to-query-string serializer
 *   (filterUrl.js filterToParams for spells; the laneFilterUrl handlers for
 *   the sibling lanes)
 */
function FilterShareRow({ filter, toParams }) {
    const { copied, copyFailedUrl, copyLink } = useCopyLink(filter, toParams);

    return (
        <div className="filter-share no-print">
            <button type="button" className="btn btn-sm btn-outline-primary" onClick={copyLink}>
                <i className="fa-solid fa-link" aria-hidden="true"></i> Copy link
            </button>
            {copied && <span className="filter-share-copied" role="status">Link copied</span>}
            {copyFailedUrl && (
                <div className="filter-share-fallback">
                    <span className="filter-share-failed" role="status">
                        Couldn&apos;t copy the link — copy it manually:
                    </span>
                    <input
                        type="text"
                        readOnly
                        className="form-control form-control-sm filter-share-fallback-input"
                        value={copyFailedUrl}
                        aria-label="Link to copy manually"
                        onFocus={(e) => e.target.select()}
                    />
                </div>
            )}
        </div>
    );
}

export default FilterShareRow;