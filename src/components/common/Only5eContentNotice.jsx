import { Link } from 'react-router-dom';
import { useRuleVersion } from '../../context/RuleVersionContext';
import './Only5eContentNotice.css';

/**
 * Version-mismatch notice for the 5e reference pages that stay served under both
 * rule versions (fighting styles, wild magic surge, ability scores). Mirror of
 * Only2024ContentNotice in the other direction: renders only when the app is set
 * to 2024 while the page's content is from the 5e rules.
 *
 * The version is read from context on every render, so the banner tracks the
 * nav toggle live — no reload, no mount-time snapshot. Renders nothing under 5e.
 * The switch button mirrors VersionGatedContentNotice's affordance (and
 * Only2024ContentNotice's): these pages serve under either version, so
 * switching just aligns the app with the content and clears the banner.
 *
 * @param {boolean} showClassesLink - Wild Magic Surge variant: adds a link to the
 *   classes page, where the 2024 surge table lives nested in the Sorcerer's major
 *   options — the only one of the three pages with a 2024 counterpart in the app.
 *   The link deep-links to the Sorcerer card (?index=sorcerer — the same param the
 *   command palette uses for classes, useSearchIndex.js), so the classes lane
 *   expands it on arrival; one more click on the Wild Magic Sorcery major option
 *   reaches the table.
 */
function Only5eContentNotice({ showClassesLink = false }) {
    const { ruleVersion, setRuleVersion } = useRuleVersion();

    if (ruleVersion !== '2024') return null;

    return (
        <div className="alert alert-warning only-5e-content-notice" role="status" data-testid="only-5e-content-notice">
            <i className="fa-solid fa-circle-info" aria-hidden="true"></i>
            <span className="only-5e-content-notice-text">
                This content is from the <strong>5e rules</strong>. The app is currently set to <strong>2024</strong>
                {showClassesLink ? (
                    <> — the 2024 surge table lives in the Sorcerer&apos;s major options on the{' '}
                        <Link to="/rules/classes?index=sorcerer">Classes</Link> page.</>
                ) : (
                    <> — this page has no 2024 counterpart.</>
                )}
            </span>
            <button
                type="button"
                className="btn btn-sm btn-outline-primary only-5e-switch-button no-print"
                onClick={() => setRuleVersion('5e')}
                data-testid="only-5e-switch"
            >
                <i className="fa-solid fa-arrows-rotate" aria-hidden="true"></i> Switch to 5e
            </button>
        </div>
    );
}

export default Only5eContentNotice;