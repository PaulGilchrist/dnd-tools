import { useEffect } from 'react';
import { useRules } from '../../data/dataService';
import { useRuleVersion } from '../../context/RuleVersionContext';
import StateMessage from '../common/StateMessage';
import RulesSearch from './RulesSearch';

function GeneralRules() {
    const { ruleVersion } = useRuleVersion();

    const { data: rulesData, loading: rulesLoading, error: rulesError, retry: retryRules } = useRules();

    useEffect(() => {
        // Data loaded
    }, [rulesData]);

    if (rulesLoading) {
        return <div className="list"><div>Loading rules...</div></div>;
    }

    // A failed data fetch is NOT an empty rules list — distinct error state +
    // retry action (same pattern as the filter lanes). This early return sits
    // above RulesSearch's empty-data guard ("No rules found."), so a failed
    // fetch no longer blames absence for a network failure.
    if (rulesError) {
        return (
            <div className="list">
                <StateMessage type="error" title="Could not load rules" message="Check your connection and try again.">
                    <button type="button" className="btn btn-sm btn-outline-primary no-print" onClick={retryRules}>
                        Try again
                    </button>
                </StateMessage>
            </div>
        );
    }

    return (
        <>
            {/* Lane page heading — the rules-lane .page-header + h1.card-title
                pattern (Conditions.jsx): the lane's print/PDF title (print.css
                hides the navbar). Sits above the sticky search wrapper, so it
                scrolls away naturally while the search bar sticks. */}
            <div className="list">
                <div className="page-header">
                    <h1 className="card-title">General Rules</h1>
                </div>
            </div>
            <RulesSearch rules={rulesData} ruleVersion={ruleVersion} />
        </>
    );
}

export default GeneralRules;
