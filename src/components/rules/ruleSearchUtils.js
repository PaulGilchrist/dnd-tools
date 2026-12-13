import { foldSmartQuotes } from '../../utils/smartQuoteFold';
import { decodeHtmlEntities, decodeHtmlEntitiesForRender } from '../../utils/htmlEntityDecode';

/**
 * Flatten all rules and subsections into a single list
 * @param {Array} rules - The rules array
 * @param {string} ruleVersion - The rule version to filter by
 * @returns {Array} Flattened list of rules and subsections
 */
export function flattenRules(rules, ruleVersion) {
    const flatList = [];

    (rules || []).forEach((rule, ruleIdx) => {
        // Filter main rule by rule version
        if (rule.rules && rule.rules !== ruleVersion) {
            return;
        }

        // Add the main rule
        flatList.push({
            type: 'rule',
            index: rule.index,
            name: rule.name,
            description: rule.description,
            ruleIdx: ruleIdx
        });

        // Add all subsections
        if (rule.subsections) {
            rule.subsections.forEach((sub, subIdx) => {
                // Filter by rule version
                if (sub.rules && sub.rules !== ruleVersion) {
                    return;
                }

                flatList.push({
                    type: 'subsection',
                    index: sub.index,
                    name: sub.name,
                    description: sub.description,
                    book: sub.book,
                    page: sub.page,
                    ruleIdx: ruleIdx,
                    subIdx: subIdx
                });
            });
        }
    });

    return flatList;
}

/**
 * Build a short snippet of description text around the first match
 * @param {string} descText - Tag-stripped, lowercased description text
 * @param {string} searchLower - Lowercased search text
 * @param {number} radius - Characters of context to keep on each side
 * @returns {string} Snippet (with ellipses when truncated), or '' if not found
 */
function buildMatchSnippet(descText, searchLower, radius = 40) {
    const pos = descText.indexOf(searchLower);
    if (pos === -1) return '';
    const start = Math.max(0, pos - radius);
    const end = Math.min(descText.length, pos + searchLower.length + radius);
    return (start > 0 ? '…' : '') +
        descText.slice(start, end) +
        (end < descText.length ? '…' : '');
}

/**
 * Find all search matches in a flattened rules list.
 * One match per rule/subsection item: an item whose name AND description
 * both contain the query is counted once, not twice (no duplicate
 * ▲▼ navigation stops on the same element). Smart/curly apostrophes fold to
 * straight on BOTH sides (shared fold — utils/smartQuoteFold.js), so a
 * U+2019 query typed via smart punctuation matches the straight-apostrophe
 * data prose ("don't" in a description) with the same result set as the
 * straight form. The fold is a 1:1 substitution, so snippet offsets stay
 * aligned with the original text. Entity-encoded punctuation decodes on the
 * data side (shared decoder — utils/htmlEntityDecode.js) AFTER tag
 * stripping, so an encoded &lt;p&gt; can never decode into a real tag for
 * the stripper to eat; the decoded text feeds matching only, never the DOM.
 * A literal-punctuation query ("can't") therefore matches prose the user
 * SEES rendered decoded ("can&#39;t").
 * @param {Array} flatRules - Flattened list from flattenRules()
 * @param {string} searchText - Raw search text (trimmed here)
 * @returns {Array} Matches, each { index, type, ruleIndex, matchText }
 */
export function findRuleMatches(flatRules, searchText) {
    const trimmedSearch = (searchText || '').trim();
    if (!trimmedSearch) return [];

    const searchLower = foldSmartQuotes(trimmedSearch).toLowerCase();
    const matches = [];

    flatRules.forEach((item, idx) => {
        // Check name (plain text — decode is a harmless no-op, keeps the
        // decode sites uniform with RuleSearchItem's gates)
        const nameHit = !!(item.name && foldSmartQuotes(decodeHtmlEntities(item.name)).toLowerCase().includes(searchLower));

        // Check desc - strip HTML tags for searching, then decode entities
        let descHit = false;
        let descText = '';
        if (item.description) {
            descText = foldSmartQuotes(decodeHtmlEntities(item.description.replace(/<[^>]*>/g, ''))).toLowerCase();
            descHit = descText.includes(searchLower);
        }

        // Single push per item — a name+desc overlap must not double-count
        if (!nameHit && !descHit) return;

        matches.push({
            index: idx,
            type: item.type,
            ruleIndex: item.index,
            matchText: nameHit ? item.name : buildMatchSnippet(descText, searchLower)
        });
    });

    return matches;
}

/**
 * Utility function to escape special regex characters
 */
function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Creates a regex pattern for highlighting text. The query is smart-quote-
 * folded (shared fold — utils/smartQuoteFold.js) before escaping: a U+2019
 * query folds to the straight apostrophe the data actually carries, so the
 * folded query still highlights its match (the data census is 100%
 * straight-apostrophe, so folding the query side aligns both sides).
 */
function createHighlightPattern(searchText) {
    if (!searchText || searchText.trim() === '') return null;
    const escaped = escapeRegExp(foldSmartQuotes(searchText.trim()));
    return new RegExp('(' + escaped + ')', 'gi');
}

/**
 * Highlights text in a string. The text side decodes the display-safe entity
 * classes first (shared decoder — utils/htmlEntityDecode.js) so a
 * literal-punctuation query ("can't") highlights entity-encoded prose
 * ("can&#39;t") that the gate counted; the decoded characters render
 * identically through the DOMPurify pipeline, and the subset can never
 * emit bare < or > as markup.
 */
export function highlightText(text, searchText) {
    if (!text || !searchText || searchText.trim() === '') {
        return text;
     }
     
    const pattern = createHighlightPattern(searchText);
    if (!pattern) return text;
     
    return decodeHtmlEntitiesForRender(text).replace(pattern, '<mark class="search-highlight">$1</mark>');
}
