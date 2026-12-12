import { highlightText } from './ruleSearchUtils';
import { renderHtmlContent } from '../../utils/htmlUtils';
import { wrapTablesInResponsiveContainer } from './ruleTableUtils';

// rules.json descriptions embed fixed-width tables (e.g. the 450px
// Size/Fragile/Resilient object-damage table) that pan the WHOLE document
// sideways at phone widths; the wrapper gives each table its own scroll
// container inside the card (run-46 improvement item). Item NAMES never
// carry tables, so only descriptions go through this path.
function renderFlowDescription(html) {
    return renderHtmlContent(wrapTablesInResponsiveContainer(html));
}

/**
 * Component to render a single rule or subsection item in the search results
 */
function RuleSearchItem({ item, isHighlighted, searchText, onRuleClick }) {
    const trimmedSearch = searchText.trim();
    const searchLower = trimmedSearch.toLowerCase();

    const handleClick = () => {
        onRuleClick(item.index);
    };

    return (
        <div
            key={`${item.type}-${item.index}`}
            id={item.index}
            className={`rules-flow-item ${isHighlighted ? 'highlighted-rule' : ''}`}
            onClick={handleClick}
        >
            {item.type === 'rule' && (
                <>
                    <h2 className="rules-flow-title">
                        {trimmedSearch && item.name && item.name.toLowerCase().includes(searchLower) ? (
                            <span dangerouslySetInnerHTML={renderHtmlContent(highlightText(item.name, trimmedSearch))} />
                        ) : (
                            item.name
                        )}
                    </h2>
                    {item.description && (
                        <div className="rules-flow-desc">
                            {trimmedSearch && item.description && item.description.toLowerCase().includes(searchLower) ? (
                                <span dangerouslySetInnerHTML={renderFlowDescription(highlightText(item.description, trimmedSearch))} />
                            ) : (
                                <div dangerouslySetInnerHTML={renderFlowDescription(item.description)} />
                            )}
                        </div>
                    )}
                </>
            )}

            {item.type === 'subsection' && (
                <>
                    <h3 className="subsection-title">
                        {trimmedSearch && item.name && item.name.toLowerCase().includes(searchLower) ? (
                            <span dangerouslySetInnerHTML={renderHtmlContent(highlightText(item.name, trimmedSearch))} />
                        ) : (
                            item.name
                        )}
                    </h3>
                    {item.description && (
                        <div className="subsection-desc">
                            {trimmedSearch && item.description && item.description.toLowerCase().includes(searchLower) ? (
                                <span dangerouslySetInnerHTML={renderFlowDescription(highlightText(item.description, trimmedSearch))} />
                            ) : (
                                <div dangerouslySetInnerHTML={renderFlowDescription(item.description)} />
                            )}
                        </div>
                    )}
                    {item.page && (
                        <div className="subsection-page">
                            {item.book} (page {item.page})
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

export default RuleSearchItem;
