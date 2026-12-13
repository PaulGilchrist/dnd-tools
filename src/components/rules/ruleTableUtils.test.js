// @maintained-by-ai 2026-12-13
/**
 * Unit-level contract for the rules-flow responsive-table wrapper
 * (run-46 improvement item: wide rules.json tables panned the whole
 * document at a 375px viewport because their inline fixed widths
 * overflowed the ~313px card content box).
 *
 * Scope note: the end-to-end path — RuleSearchItem rendering a wrapped,
 * DOMPurify-sanitized description through the real htmlUtils (no mocks),
 * including the search-highlight composition — is locked in
 * RuleSearchItem.test.jsx. This file covers only what that e2e file
 * cannot reach: the multi-table case, pass-through of non-table input,
 * and the two invalid-markup guards (idempotency, nested tables).
 */
import { describe, it, expect } from 'vitest';
import { wrapTablesInResponsiveContainer } from './ruleTableUtils';

// Mirrors the real offending table from rules.json (the Objects subsection's
// Size/Fragile/Resilient object-damage table, inline width:450px).
const SIZE_FRAGILE_RESILIENT =
    "<p>Objects are immune to poison damage.</p>" +
    "<table class='table table-condensed' style='width:450px;'>" +
    '<thead><tr><th>Size</th><th>Fragile</th><th>Resilient</th></tr></thead>' +
    '<tbody><tr><td>Tiny (bottle, lock)</td><td>2 (1d4)</td><td>5 (2d4)</td></tr></tbody>' +
    '</table>';

describe('wrapTablesInResponsiveContainer', () => {
    it('wraps every top-level table in place — prose and table markup untouched', () => {
        const twoTables =
            SIZE_FRAGILE_RESILIENT +
            '<p>between</p>' +
            '<table><tr><td>b</td></tr></table>';
        const wrapped = wrapTablesInResponsiveContainer(twoTables);
        const doc = new DOMParser().parseFromString(wrapped, 'text/html');
        const wrappers = doc.querySelectorAll('div.table-responsive');

        // One wrapper per top-level table...
        expect(wrappers).toHaveLength(2);
        // ...and each wrapper is the table's DIRECT parent, so overflow-x on
        // it governs the table's scroll box
        wrappers.forEach((wrapper) => {
            expect(wrapper.querySelector(':scope > table')).not.toBeNull();
            // Surrounding prose stays outside the wrappers
            expect(wrapper.querySelector('p')).toBeNull();
        });
        expect(doc.body.querySelectorAll(':scope > p')).toHaveLength(2);

        // Scroll fix, not shrink: the offending table keeps its inline width,
        // classes, and all cells
        const table = wrappers[0].querySelector('table');
        expect(table.getAttribute('style')).toContain('width:450px');
        expect(table.className).toContain('table');
        expect(Array.from(table.querySelectorAll('th')).map((th) => th.textContent)).toEqual([
            'Size',
            'Fragile',
            'Resilient'
        ]);
        expect(table.querySelectorAll('td')).toHaveLength(3);
    });

    it('passes table-less strings and non-string values through byte-identical (fast path)', () => {
        const plain = '<p>No table here.</p><ul><li>one</li></ul>';
        expect(wrapTablesInResponsiveContainer(plain)).toBe(plain);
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
});