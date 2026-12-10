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
 * ▲▼ navigation stops on the same element).
 * @param {Array} flatRules - Flattened list from flattenRules()
 * @param {string} searchText - Raw search text (trimmed here)
 * @returns {Array} Matches, each { index, type, ruleIndex, matchText }
 */
export function findRuleMatches(flatRules, searchText) {
    const trimmedSearch = (searchText || '').trim();
    if (!trimmedSearch) return [];

    const searchLower = trimmedSearch.toLowerCase();
    const matches = [];

    flatRules.forEach((item, idx) => {
        // Check name
        const nameHit = !!(item.name && item.name.toLowerCase().includes(searchLower));

        // Check desc - strip HTML tags for searching
        let descHit = false;
        let descText = '';
        if (item.description) {
            descText = item.description.replace(/<[^>]*>/g, '').toLowerCase();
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
export function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Creates a regex pattern for highlighting text
 */
export function createHighlightPattern(searchText) {
    if (!searchText || searchText.trim() === '') return null;
    const escaped = escapeRegExp(searchText.trim());
    return new RegExp('(' + escaped + ')', 'gi');
}

/**
 * Highlights text in a string
 */
export function highlightText(text, searchText) {
    if (!text || !searchText || searchText.trim() === '') {
        return text;
     }
     
    const pattern = createHighlightPattern(searchText);
    if (!pattern) return text;
     
    return text.replace(pattern, '<mark class="search-highlight">$1</mark>');
}

/**
 * Extracts all searchable text from a rule and its subsections
 */
export function extractRuleText(rule) {
    let text = rule.name || '';
     
    if (rule.subsections) {
        rule.subsections.forEach(sub => {
            if (sub.name) text += ' ' + sub.name;
            if (sub.description) text += ' ' + sub.description;
         });
     }
     
    return text;
}

/**
 * Checks if a rule contains the search text
 */
export function ruleMatchesSearch(rule, searchText) {
    if (!searchText || searchText.trim() === '') return true;
     
    const ruleText = extractRuleText(rule);
    const searchLower = searchText.toLowerCase();
     
    return ruleText.toLowerCase().includes(searchLower);
}
