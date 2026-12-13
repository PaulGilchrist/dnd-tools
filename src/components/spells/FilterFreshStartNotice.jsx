import { useEffect, useState } from 'react';
import { FILTER_FRESH_START_DISMISS_MS } from './filterFreshStartHint';
import './FilterFreshStartNotice.css';

/**
 * Transient hint for the first version-toggle flip (2026-12-13 QA backlog):
 * when the remounted lane starts at DEFAULTS — a first visit into a keyless
 * sibling version, or a cross-tab adoption whose incoming key was seeded with
 * defaults by the other tab — the visible filter clears mid-session, a
 * per-version key design the user experiences as "my filter vanished". The
 * hint names the INCOMING version, states the filters start fresh, and never
 * claims the old filter was deleted (it is retained under its own key and
 * returns on switch-back).
 *
 * PRESENTATIONAL half: the decision (versionSwitchFilterDrop in
 * filterFreshStartHint.js) is made by the Spells lane at MOUNT time and
 * passed in as `fromVersion` — a cold first flip fetches the incoming
 * version's dataset before this notice mounts, and the lane's save effect
 * seeds the incoming filter key in that window, so the key-absent check
 * cannot run here. Auto-dismisses after FILTER_FRESH_START_DISMISS_MS; pure
 * in-memory UI state — no localStorage key, so a reload never re-shows it.
 * Alert-style pattern reference: DeepLinkHiddenNotice.
 */
function FilterFreshStartNotice({ fromVersion, ruleVersion }) {
    const [dismissed, setDismissed] = useState(false);

    useEffect(() => {
        if (!fromVersion) {
            return undefined;
        }
        const timer = setTimeout(() => setDismissed(true), FILTER_FRESH_START_DISMISS_MS);
        return () => clearTimeout(timer);
    }, [fromVersion]);

    if (!fromVersion || dismissed) {
        return null;
    }

    return (
        <div className="alert alert-warning filter-fresh-start-notice" role="status" data-testid="filter-fresh-start-notice">
            <i className="fa-solid fa-circle-info" aria-hidden="true"></i>
            <span className="filter-fresh-start-notice-text">
                Spell filters start fresh for <strong>{ruleVersion}</strong> — your <strong>{fromVersion}</strong> filters are saved and return when you switch back.
            </span>
        </div>
    );
}

export default FilterFreshStartNotice;