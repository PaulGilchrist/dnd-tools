import { useEffect } from 'react';
import { useRules } from '../../data/dataService';
import { useRuleVersion } from '../../context/RuleVersionContext';
import RulesSearch from './RulesSearch';

function GeneralRules() {
    const { ruleVersion } = useRuleVersion();

    const { data: rulesData, loading: rulesLoading } = useRules();

    useEffect(() => {
        // Data loaded
    }, [rulesData]);

    if (rulesLoading) {
        return <div className="list"><div>Loading rules...</div></div>;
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
