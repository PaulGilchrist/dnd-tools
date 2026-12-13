// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { decodeHtmlEntities, decodeHtmlEntitiesForRender } from './htmlEntityDecode';

// Direct unit checks of the shared entity decoder. Matcher-side behavior
// (literal-punctuation query vs entity-encoded prose) is locked in
// ruleSearchUtils.test.js, the highlight/render path in
// RuleSearchItem.test.jsx — no duplication here.

describe('decodeHtmlEntities', () => {
    it('decodes the apostrophe entity the rules.json prose actually carries', () => {
        // Real data shape: "can&#39;t" ×43 in rules.json descriptions
        // (367 total &#39;), rendered decoded by the DOM.
        expect(decodeHtmlEntities('you can&#39;t see it')).toBe("you can't see it");
    });

    it('decodes &quot;, &amp;, &lt; and &gt; — the full backlog entity class', () => {
        expect(decodeHtmlEntities('say &quot;go&quot;')).toBe('say "go"');
        expect(decodeHtmlEntities('AT&amp;T')).toBe('AT&T');
        expect(decodeHtmlEntities('5 &lt; 10 &gt; 2')).toBe('5 < 10 > 2');
    });

    it('decodes every occurrence, not just the first', () => {
        expect(decodeHtmlEntities('don&#39;t and don&#39;t stop')).toBe("don't and don't stop");
    });

    it('passes entity-free text through unchanged (identity)', () => {
        // rules.json NAMES carry zero entities, so the name-side decode is
        // a no-op — decoding both sides is always safe.
        expect(decodeHtmlEntities("Thieves' Tools")).toBe("Thieves' Tools");
        expect(decodeHtmlEntities('plain text')).toBe('plain text');
        expect(decodeHtmlEntities('')).toBe('');
    });

    it('leaves &nbsp; untouched (out of scope — NBSP normalization is a separate concern)', () => {
        expect(decodeHtmlEntities('a&nbsp;b')).toBe('a&nbsp;b');
    });

    it('is a single pass — never double-decodes', () => {
        // "&amp;lt;" is the literal TEXT "&lt;"; one decode pass must not
        // cascade it to "<" (replacements are never rescanned), matching
        // the browser's own one-decode rendering.
        expect(decodeHtmlEntities('&amp;lt;')).toBe('&lt;');
        expect(decodeHtmlEntities('&amp;#39;')).toBe('&#39;');
    });
});

describe('decodeHtmlEntitiesForRender', () => {
    it('decodes the display-safe classes (&#39;/&quot;/&amp;)', () => {
        expect(decodeHtmlEntitiesForRender('can&#39;t &quot;go&quot; AT&amp;T'))
            .toBe("can't \"go\" AT&T");
    });

    it('leaves &lt;/&gt; ENCODED — the highlight output re-enters the HTML pipeline and must never emit bare < or > as markup', () => {
        expect(decodeHtmlEntitiesForRender('5 &lt; 10 &gt; 2')).toBe('5 &lt; 10 &gt; 2');
    });

    it('is single-pass and entity-free identity, like the full decoder', () => {
        expect(decodeHtmlEntitiesForRender('&amp;lt;')).toBe('&lt;');
        expect(decodeHtmlEntitiesForRender('plain')).toBe('plain');
    });
});
