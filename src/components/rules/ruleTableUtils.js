/**
 * Table-wrapper utilities for the rules-flow descriptions.
 *
 * rules.json descriptions embed fixed-width tables (e.g. the 450px
 * Size/Fragile/Resilient object-damage table, the 350px XP table). Inside
 * the ~313px card content box at a 375px phone viewport those widths pan
 * the WHOLE document sideways (run-46 improvement item: docScrollWidth 481
 * at a 375px viewport on /rules/general). Wrapping each table in
 * Bootstrap's `.table-responsive` (`overflow-x: auto`) gives it its own
 * scroll container: wide tables scroll inside the card instead of panning
 * the document, and on wide containers the wrapper is inert — `overflow-x:
 * auto` shows no scrollbar while the table fits, so desktop rendering is
 * unchanged.
 *
 * This utility does NOT sanitize. It runs BEFORE `renderHtmlContent` so
 * DOMPurify still governs what reaches the page — `div` and `class` are in
 * its allow lists, so the wrapper survives sanitization.
 */

// Fast-path guard: only re-serialize when a table-open tag is present, so
// table-less descriptions (the vast majority) pass through byte-identical.
const TABLE_OPEN = /<table[\s>]/i;

/**
 * Wrap every `<table>` in the given HTML string in a Bootstrap
 * `.table-responsive` horizontal-scroll container. Strings without tables
 * return unchanged; an already-wrapped table is left alone (idempotent).
 * Tables nested inside another table are skipped — the outer wrapper's
 * scroll container covers them, and a wrapper div is invalid table markup.
 *
 * @param {string} htmlContent - Raw HTML (pre-sanitization)
 * @returns {string} HTML with each top-level table wrapped
 */
export function wrapTablesInResponsiveContainer(htmlContent) {
    if (!htmlContent || typeof htmlContent !== 'string' || !TABLE_OPEN.test(htmlContent)) {
        return htmlContent;
    }

    const doc = new DOMParser().parseFromString(htmlContent, 'text/html');

    doc.querySelectorAll('table').forEach((table) => {
        // Nested — the outer table's wrapper covers it, and a wrapper div
        // would be invalid markup inside a table. (closest() would match the
        // table ITSELF, so the ancestor check starts at the parent.)
        if (table.parentElement && table.parentElement.closest('table')) return;
        const parent = table.parentElement;
        if (!parent || parent.classList.contains('table-responsive')) return; // already wrapped
        const wrapper = doc.createElement('div');
        wrapper.className = 'table-responsive';
        parent.replaceChild(wrapper, table);
        wrapper.appendChild(table);
    });

    return doc.body.innerHTML;
}