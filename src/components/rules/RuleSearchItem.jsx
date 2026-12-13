import { highlightText } from './ruleSearchUtils';
import { foldSmartQuotes } from '../../utils/smartQuoteFold';
import { decodeHtmlEntities } from '../../utils/htmlEntityDecode';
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
    // Smart-quote fold on the query side (shared fold — utils/smartQuoteFold.js)
    // so the highlight gates agree with findRuleMatches for curly-apostrophe
    // queries: the data census is 100% straight-apostrophe, so folding the
    // query aligns it with the data on either side of every gate below.
    // The data side decodes entity-encoded punctuation (shared decoder —
    // utils/htmlEntityDecode.js, same full class findRuleMatches uses) so a
    // literal-punctuation query ("can't") passes the gate for entity-encoded
    // prose ("can&#39;t") the user SEES rendered decoded.
    // highlightText folds internally (createHighlightPattern), so the raw
    // trimmedSearch is what it receives.
    const searchLower = foldSmartQuotes(trimmedSearch).toLowerCase();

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
                        {trimmedSearch && item.name && decodeHtmlEntities(item.name).toLowerCase().includes(searchLower) ? (
                            <span dangerouslySetInnerHTML={renderHtmlContent(highlightText(item.name, trimmedSearch))} />
                        ) : (
                            item.name
                        )}
                    </h2>
                    {item.description && (
                        <div className="rules-flow-desc">
                            {trimmedSearch && item.description && decodeHtmlEntities(item.description).toLowerCase().includes(searchLower) ? (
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
                        {trimmedSearch && item.name && decodeHtmlEntities(item.name).toLowerCase().includes(searchLower) ? (
                            <span dangerouslySetInnerHTML={renderHtmlContent(highlightText(item.name, trimmedSearch))} />
                        ) : (
                            item.name
                        )}
                    </h3>
                    {item.description && (
                        <div className="subsection-desc">
                            {trimmedSearch && item.description && decodeHtmlEntities(item.description).toLowerCase().includes(searchLower) ? (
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
