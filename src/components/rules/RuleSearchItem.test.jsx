// @maintained-by-ai 2026-12-13
/**
 * End-to-end lock for the rules-flow item renderer (run-46 improvement item):
 * the 450px Size/Fragile/Resilient and 350px XP tables in rules.json
 * descriptions overflowed the ~313px card content box at a 375px viewport
 * and panned the WHOLE document (docScrollWidth 481). Descriptions now render
 * through wrapTablesInResponsiveContainer BEFORE DOMPurify sanitization, and
 * the wrapper must survive that sanitization.
 *
 * Scope: unlike sibling item tests (ConditionItem/AbilityScore/RaceItem), this
 * file does NOT mock htmlUtils — the real DOMPurify path is what ships, so
 * wrapper-survives-sanitization AND "descriptions are sanitized at all" are
 * locked here end-to-end. Unit-level wrapper behavior (multi-table,
 * idempotency, nested-table guards) lives in ruleTableUtils.test.js;
 * highlightText itself is locked in ruleSearchUtils.test.js; click-to-anchor
 * wiring is locked in RulesSearch.test.jsx.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import RuleSearchItem from './RuleSearchItem';

// The real offending table from rules.json (Equipment → Objects subsection)
const OBJECTS_DESCRIPTION =
    '<p>Hit points for huge objects follow the same rules.</p>' +
    "<table class='table table-condensed table-striped table-hover' style='width:450px;'>" +
    '<thead><tr><th>Size</th><th>Fragile</th><th>Resilient</th></tr></thead>' +
    '<tbody><tr><td>Tiny (bottle, lock)</td><td>2 (1d4)</td><td>5 (2d4)</td></tr></tbody>' +
    '</table>';

const makeRule = (description) => ({
    type: 'rule',
    index: 'equipment',
    name: 'Equipment',
    description
});

const makeSubsection = (description) => ({
    type: 'subsection',
    index: 'objects',
    name: 'Objects',
    description,
    book: 'PHB',
    page: 147
});

const renderItem = (item, props = {}) =>
    render(<RuleSearchItem item={item} searchText="" onRuleClick={vi.fn()} {...props} />);

describe('RuleSearchItem description rendering (responsive-table + sanitization lock)', () => {
    it.each([
        ['rule', makeRule(OBJECTS_DESCRIPTION), '.rules-flow-desc'],
        ['subsection', makeSubsection(OBJECTS_DESCRIPTION), '.subsection-desc']
    ])('wraps a %s description table in a .table-responsive scroll container', (_label, item, descClass) => {
        const { container } = renderItem(item);

        const wrapper = container.querySelector(`${descClass} div.table-responsive`);
        expect(wrapper).not.toBeNull();
        expect(wrapper.querySelector(':scope > table')).not.toBeNull();
        // Scroll-fix, not shrink: the table keeps its full content through
        // real DOMPurify sanitization.
        expect(Array.from(wrapper.querySelectorAll('th')).map((th) => th.textContent)).toEqual([
            'Size',
            'Fragile',
            'Resilient'
        ]);
    });

    it('leaves table-less descriptions without a wrapper (no extra chrome)', () => {
        const { container } = renderItem(makeRule('<p>Plain prose, no tables.</p>'));

        expect(container.querySelector('.table-responsive')).toBeNull();
        expect(screen.getByText('Plain prose, no tables.')).toBeInTheDocument();
    });

    it('wraps the table in the HIGHLIGHT path too (a query matching table text)', () => {
        // "resilient" matches the raw description → the span highlight path
        // renders; the wrapper must survive that path or the document pans
        // again whenever a search hits table content.
        const { container } = renderItem(makeRule(OBJECTS_DESCRIPTION), {
            searchText: 'resilient'
        });

        const wrapper = container.querySelector('.rules-flow-desc div.table-responsive');
        expect(wrapper).not.toBeNull();
        const marks = wrapper.querySelectorAll('mark.search-highlight');
        expect(marks).toHaveLength(1);
        expect(marks[0].textContent).toBe('Resilient');
    });

    it('sanitizes hostile descriptions (the component must not bypass DOMPurify)', () => {
        // Wrapper survival through sanitization is locked above; this locks
        // that descriptions go through renderHtmlContent AT ALL — swapping in
        // a raw dangerouslySetInnerHTML would still pass the wrapper tests.
        const hostile = '<table><tr><td><script>alert(1)</script>x</td></tr></table>';
        const { container } = renderItem(makeRule(hostile));

        expect(container.querySelector('script')).toBeNull();
        expect(container.textContent).not.toContain('alert');
        expect(container.querySelector('.table-responsive table')).not.toBeNull();
    });

    it('renders the highlight path for a smart (curly) apostrophe query against straight-apostrophe text', () => {
        // The gate (foldSmartQuotes on the query side) must agree with
        // findRuleMatches: a U+2019 query matches the straight-apostrophe
        // description, so the <mark> span renders — pre-fix the gate compared
        // the raw curly query and silently fell back to plain text.
        const { container } = renderItem(
            makeRule('<p>Characters don\'t suffer penalties for a fast pace.</p>'),
            { searchText: 'don\u2019t' }
        );

        const marks = container.querySelectorAll('.rules-flow-desc mark.search-highlight');
        expect(marks).toHaveLength(1);
        expect(marks[0].textContent).toBe("don't");
        // Straight-form regression: identical highlight behavior.
        const straight = renderItem(
            makeRule('<p>Characters don\'t suffer penalties for a fast pace.</p>'),
            { searchText: "don't" }
        );
        expect(straight.container.querySelectorAll('mark.search-highlight')).toHaveLength(1);
    });

    it('renders the highlight path for an entity-encoded description with a literal-apostrophe query', () => {
        // Real data shape: rules.json carries "can&#39;t" (367×). The gate
        // decodes the entity so the <mark> span renders (pre-fix the raw
        // encoded description failed the gate and a counted match had no
        // highlight), and the DOM text shows the decoded apostrophe only.
        const { container } = renderItem(
            makeRule('<p>You can&#39;t flank an enemy that has total cover.</p>'),
            { searchText: "can't" }
        );

        const marks = container.querySelectorAll('.rules-flow-desc mark.search-highlight');
        expect(marks).toHaveLength(1);
        expect(marks[0].textContent).toBe("can't");
        const desc = container.querySelector('.rules-flow-desc');
        expect(desc.textContent).toContain("can't");
        expect(desc.textContent).not.toContain('&#39;');
    });

    it('renders the highlight path for a &quot;-encoded description with a literal double-quote query', () => {
        const { container } = renderItem(
            makeRule('<p>The rules say &quot;ready&quot; action is ready.</p>'),
            { searchText: '"ready"' }
        );

        const marks = container.querySelectorAll('.rules-flow-desc mark.search-highlight');
        expect(marks).toHaveLength(1);
        expect(marks[0].textContent).toBe('"ready"');
    });
});