/**
 * Locks the responsive-table wrapper in the rules-flow item renderer
 * (run-46 improvement item: the 450px Size/Fragile/Resilient and 350px XP
 * tables in rules.json descriptions overflowed the ~313px card content box
 * at a 375px viewport and panned the WHOLE document — docScrollWidth 481).
 * Descriptions now render through `renderFlowDescription`, which wraps each
 * table in Bootstrap's `.table-responsive` scroll container BEFORE
 * DOMPurify sanitization.
 *
 * Unlike sibling item tests (ConditionItem/AbilityScore/RaceItem), this
 * file does NOT mock htmlUtils — the real DOMPurify path is what ships, so
 * the wrapper-survives-sanitization contract is locked end-to-end here.
 * (The jsdom-computed-scroll seam doesn't exist; the live browser pass
 * verifies overflow-x/scrollWidth on the rendered wrappers.)
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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

describe('RuleSearchItem responsive tables (mobile-overflow lock)', () => {
    it('wraps a rule description table in a .table-responsive scroll container', () => {
        const { container } = renderItem(makeRule(OBJECTS_DESCRIPTION));

        const wrapper = container.querySelector('.rules-flow-desc div.table-responsive');
        expect(wrapper).not.toBeNull();
        expect(wrapper.querySelector(':scope > table')).not.toBeNull();
        // Scroll-fix, not shrink: the table keeps its full content
        expect(Array.from(wrapper.querySelectorAll('th')).map((th) => th.textContent)).toEqual([
            'Size',
            'Fragile',
            'Resilient'
        ]);
    });

    it('wraps a subsection description table the same way', () => {
        const { container } = renderItem(makeSubsection(OBJECTS_DESCRIPTION));

        const wrapper = container.querySelector('.subsection-desc div.table-responsive');
        expect(wrapper).not.toBeNull();
        expect(wrapper.querySelector(':scope > table')).not.toBeNull();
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
        expect(wrapper.querySelectorAll('mark.search-highlight')).toHaveLength(1);
        expect(wrapper.textContent).toContain('Resilient');
    });

    it('still sanitizes hostile table content inside the wrapper', () => {
        const hostile =
            '<table><tr><td><script>alert(1)</script>x</td></tr></table>';
        const { container } = renderItem(makeRule(hostile));

        expect(container.querySelector('.table-responsive')).not.toBeNull();
        expect(container.querySelector('script')).toBeNull();
    });

    it('keeps the click-to-anchor behavior (adjacent contract)', () => {
        const onRuleClick = vi.fn();
        renderItem(makeRule(OBJECTS_DESCRIPTION), { onRuleClick });

        fireEvent.click(screen.getByText('Equipment'));
        expect(onRuleClick).toHaveBeenCalledWith('equipment');
    });
});