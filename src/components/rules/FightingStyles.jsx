import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useFightingStyles } from '../../data/dataService';
import { scrollIntoView } from '../../data/utils';
import { slugify, normaliseIndexParam } from '../../utils/slug';
import Only5eContentNotice from '../common/Only5eContentNotice';
import StateMessage from '../common/StateMessage';

/**
 * The 5e fighting styles.
 *
 * `fighting-styles.json` was orphaned — no hook, no route, never fetched — even though class
 * features reference fighting styles by name (`subfeature_options`). A dedicated page makes those
 * references resolvable.
 *
 * The file is `{ name, description }` and nothing else, so unlike the other reference pages there
 * is nothing to filter on beyond the name.
 */
function FightingStyles() {
    const { data: styles, loading, error, retry } = useFightingStyles();

    // Flat-lane deep link: the command palette writes ?index=<slug> for Fighting style
    // results (useSearchIndex.js), so the lane must consume the param like its card-lane
    // siblings (Maneuvers2024 pattern) — minus the expand, since a flat item has no body.
    // normaliseIndexParam (= slugify) keeps reads case/space tolerant, matching the
    // races/maneuvers/backgrounds lanes.
    const [searchParams] = useSearchParams();
    const deepLinkTarget = normaliseIndexParam(searchParams.get('index') || '');

    // Scroll to the deep-linked item once data is loaded — the effect deps include the
    // data so the scroll fires after the items render, not during the loading state
    // (Maneuvers2024/Races pattern). Only scroll when the target resolves against the
    // rendered roster, so a garbage/dead ?index= is a silent no-op.
    useEffect(() => {
        if (styles && styles.length > 0 && deepLinkTarget) {
            const target = styles.find((style) => slugify(style.name) === deepLinkTarget);
            if (target) {
                scrollIntoView(deepLinkTarget);
            }
        }
    }, [styles, deepLinkTarget]);

    if (loading) {
        return <div className="list"><div>Loading fighting styles...</div></div>;
    }

    // A failed data fetch is NOT an empty list — distinct error state +
    // retry action (same pattern as the filter lanes; the deferred remainder
    // of bug-data-fetch-failure-silent-empty-state).
    if (error) {
        return (
            <div className="list">
                <StateMessage type="error" title="Could not load fighting styles" message="Check your connection and try again.">
                    <button type="button" className="btn btn-sm btn-outline-primary no-print" onClick={retry}>
                        Try again
                    </button>
                </StateMessage>
            </div>
        );
    }

    if (!Array.isArray(styles) || styles.length === 0) {
        return <div className="list"><div>No fighting styles found.</div></div>;
    }

    return (
        <div className="list">
            {/* Above the page-header, matching the 2024-only pages' top-of-page banner placement. */}
            <Only5eContentNotice />
            <div className="page-header">
                <h1 className="card-title">Fighting Styles</h1>
                <div className="page-description">A fighting style is a specialization granted by classes such as the Fighter, Ranger and Paladin. It modifies how you attack, defend or move. Unless the description says otherwise, you cannot take the same style more than once.</div>
            </div>
            {styles.map((style) => (
                // id is slugify(name) (same convention as Maneuver2024/Feat2024): raw display
                // names carry whitespace, which is invalid in an HTML id and unreachable via
                // plain CSS selectors. The display name still renders verbatim below.
                <div key={style.name} className="fighting-style-item" id={slugify(style.name)}>
                    <div className="fighting-style-name">{style.name}</div>
                    <div className="fighting-style-description">{style.description}</div>
                </div>
            ))}
        </div>
    );
}

export default FightingStyles;