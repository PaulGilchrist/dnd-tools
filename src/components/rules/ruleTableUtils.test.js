/**
 * Locks the rules-flow responsive-table wrapper (run-46 improvement item:
 * wide rules.json tables panned the whole document at a 375px viewport —
 * docScrollWidth 481 — because their inline fixed widths overflowed the
 * ~313px card content box). `wrapTablesInResponsiveContainer` must put
 * every top-level table inside a Bootstrap `.table-responsive`
 * (`overflow-x: auto`) scroll container so the table scrolls inside the
 * card instead of the document.
 *
 * jsdom has no computed-layout seam, so the scroll behavior itself is
 * verified live in the browser; these tests lock the DOM transform that
 * delivers it — plus the composition contract with `renderHtmlContent`
 * (the wrapper must SURVIVE DOMPurify sanitization, which is what keeps
 * the fix on the safe-rendering path).
 */
import { describe, it, expect } from 'vitest';
import { wrapTablesInResponsiveContainer } from './ruleTableUtils';
import { renderHtmlContent } from '../../utils/htmlUtils';

// Mirrors the real offending table from rules.json (the Objects subsection's
// Size/Fragile/Resilient object-damage table, inline width:450px).
const SIZE_FRAGILE_RESILIENT =
    "<p>Objects are immune to poison damage.</p>" +
    "<table class='table table-condensed' style='width:450px;'>" +
    '<thead><tr><th>Size</th><th>Fragile</th><th>Resilient</th></tr></thead>' +
    '<tbody><tr><td>Tiny (bottle, lock)</td><td>2 (1d4)</td><td>5 (2d4)</td></tr></tbody>' +
    '</table>';

describe('wrapTablesInResponsiveContainer', () => {
    it('wraps a table in a div.table-responsive container', () => {
        const wrapped = wrapTablesInResponsiveContainer(SIZE_FRAGILE_RESILIENT);
        const doc = new DOMParser().parseFromString(wrapped, 'text/html');
        const wrapper = doc.querySelector('div.table-responsive');

        expect(wrapper).not.toBeNull();
        // The table sits DIRECTLY inside the wrapper — the wrapper is the
        // table's parent, so overflow-x on it governs the table's scroll box
        expect(wrapper.querySelector(':scope > table')).not.toBeNull();
        // The surrounding prose is untouched and stays outside the wrapper
        expect(wrapper.parentElement.querySelector('p')).not.toBeNull();
    });

    it('preserves the table markup (inline width, classes, cells) — a scroll fix, not a shrink', () => {
        const wrapped = wrapTablesInResponsiveContainer(SIZE_FRAGILE_RESILIENT);
        const doc = new DOMParser().parseFromString(wrapped, 'text/html');
        const table = doc.querySelector('table');

        expect(table.getAttribute('style')).toContain('width:450px');
        expect(table.className).toContain('table');
        expect(Array.from(table.querySelectorAll('th')).map((th) => th.textContent)).toEqual([
            'Size',
            'Fragile',
            'Resilient'
        ]);
        expect(table.querySelectorAll('td')).toHaveLength(3);
    });

    it('wraps every top-level table when a description carries several', () => {
        const twoTables =
            '<table><tr><td>a</td></tr></table>' +
            '<p>between</p>' +
            '<table><tr><td>b</td></tr></table>';
        const wrapped = wrapTablesInResponsiveContainer(twoTables);
        const doc = new DOMParser().parseFromString(wrapped, 'text/html');

        expect(doc.querySelectorAll('div.table-responsive > table')).toHaveLength(2);
    });

    it('passes table-less descriptions through byte-identical (fast path)', () => {
        const plain = '<p>No table here.</p><ul><li>one</li></ul>';
        expect(wrapTablesInResponsiveContainer(plain)).toBe(plain);
    });

    it('passes falsy and non-string values through unchanged', () => {
        expect(wrapTablesInResponsiveContainer(null)).toBeNull();
        expect(wrapTablesInResponsiveContainer(undefined)).toBeUndefined();
        expect(wrapTablesInResponsiveContainer('')).toBe('');
        expect(wrapTablesInResponsiveContainer(123)).toBe(123);
    });

    it('is idempotent — a second pass does not nest wrappers', () => {
        const once = wrapTablesInResponsiveContainer(SIZE_FRAGILE_RESILIENT);
        const twice = wrapTablesInResponsiveContainer(once);
        const doc = new DOMParser().parseFromString(twice, 'text/html');

        expect(doc.querySelectorAll('div.table-responsive')).toHaveLength(1);
        expect(doc.querySelectorAll('div.table-responsive div.table-responsive')).toHaveLength(0);
    });

    it('keeps search-highlight marks inside the wrapped table', () => {
        // The highlight path runs highlightText BEFORE wrapping — a query
        // matching table text must still render <mark> inside the wrapper.
        const highlighted =
            "<table style='width:450px;'><thead><tr><th>Size</th></tr></thead>" +
            '<tbody><tr><td><mark class="search-highlight">Tiny</mark></td></tr></tbody></table>';
        const wrapped = wrapTablesInResponsiveContainer(highlighted);
        const doc = new DOMParser().parseFromString(wrapped, 'text/html');

        expect(doc.querySelector('div.table-responsive mark.search-highlight')).not.toBeNull();
    });

    it('skips tables nested inside another table (the outer wrapper covers them)', () => {
        // No nested tables exist in rules.json today; the guard keeps a
        // wrapper div out of invalid table markup if one ever appears.
        const nested = '<table><tr><td><table><tr><td>inner</td></tr></table></td></tr></table>';
        const wrapped = wrapTablesInResponsiveContainer(nested);
        const doc = new DOMParser().parseFromString(wrapped, 'text/html');

        expect(doc.querySelectorAll('div.table-responsive')).toHaveLength(1);
        expect(doc.querySelectorAll('div.table-responsive table')).toHaveLength(2);
    });

    describe('composition with renderHtmlContent (safe-rendering contract)', () => {
        it('the wrapper survives DOMPurify (div + class are allowed)', () => {
            // If 'div' or 'class' ever left the allow list, the wrapper would
            // be stripped and the mobile overflow would return silently.
            const safe = renderHtmlContent(wrapTablesInResponsiveContainer(SIZE_FRAGILE_RESILIENT));
            const doc = new DOMParser().parseFromString(safe.__html, 'text/html');

            expect(doc.querySelector('div.table-responsive > table')).not.toBeNull();
        });

        it('still sanitizes content inside the wrapper', () => {
            const hostile =
                '<table><tr><td onclick="alert(1)"><script>alert(2)</script>cell</td></tr></table>';
            const safe = renderHtmlContent(wrapTablesInResponsiveContainer(hostile));
            const doc = new DOMParser().parseFromString(safe.__html, 'text/html');

            expect(doc.querySelector('div.table-responsive')).not.toBeNull();
            expect(doc.querySelector('script')).toBeNull();
            expect(doc.querySelector('td').getAttribute('onclick')).toBeNull();
        });
    });
});