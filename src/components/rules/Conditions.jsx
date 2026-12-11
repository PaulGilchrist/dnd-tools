import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useConditions } from '../../data/dataService';
import { scrollIntoView } from '../../data/utils';
import { useRuleVersion } from '../../context/RuleVersionContext';
import StateMessage from '../common/StateMessage';
import ConditionItem from './ConditionItem';

function Conditions() {
    const { ruleVersion } = useRuleVersion();
    const [searchParams, setSearchParams] = useSearchParams();

    // Derive shownCard from URL params (normalize spaces to hyphens to match card indices)
    const shownCard = (searchParams.get('index') || '').replace(/[\s+]/g, '-');

    // Scroll to shown card when it changes
    useEffect(() => {
        if (shownCard) {
            requestAnimationFrame(() => scrollIntoView(shownCard));
        }
    }, [shownCard]);

    // Fetch data
    const { data: conditionsData, loading: conditionsLoading, error: conditionsError, retry: retryConditionsData } = useConditions();

    const expandCard = (index, expanded) => {
        if (expanded) {
            setSearchParams({ index });
        } else {
            setSearchParams({});
        }
    };

    if (conditionsLoading) {
        return <div className="list"><div>Loading conditions...</div></div>;
    }

    // A failed data fetch is NOT a silent empty list — distinct error state +
    // retry action (same pattern as the filter lanes; the deferred remainder
    // of bug-data-fetch-failure-silent-empty-state).
    if (conditionsError) {
        return (
            <div className="list">
                <StateMessage type="error" title="Could not load conditions" message="Check your connection and try again.">
                    <button type="button" className="btn btn-sm btn-outline-primary no-print" onClick={retryConditionsData}>
                        Try again
                    </button>
                </StateMessage>
            </div>
        );
    }

    return (
        <div className="list">
            <div className="page-header">
                <h1 className="card-title">Conditions</h1>
                <div className="page-description">A condition is a tempotary game state. The definition of a condition says how it affects its recipient, and various rules define how to end a condition. A condition doesn&apos;t stack with itself; a recipient either has a condition or doesn&apos;t. The Exhaustion condition is an exception to that rule.</div>
            </div>
            {conditionsData?.map((condition) => {
                // Filter conditions based on ruleVersion
                // If condition has a rules property, only show if it matches the current ruleVersion
                // Otherwise, show the condition (default to 5e behavior)
              if (condition.rules && condition.rules !== ruleVersion) {
                  return null;
               }
               return (
                    /* No id here: the inner ConditionItem card carries
                       id={condition.index}; duplicating it on the wrapper is
                       invalid HTML (d83b305 pattern). */
                    <div key={condition.index}>
                        <ConditionItem 
                          condition={condition}
                          expand={shownCard === condition.index}
                          onExpand={(expanded) => expandCard(condition.index, expanded)}
                          ruleVersion={ruleVersion}
                        />
                    </div>
                );
            })}
        </div>
    );
}

export default Conditions;
