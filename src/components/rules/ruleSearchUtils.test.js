// @maintained-by-ai 2026-12-13
// Behavioral coverage for the rules-search utilities. Only functions the
// production path actually uses are exercised through their public entry
// points: highlightText (RuleSearchItem.jsx) and findRuleMatches
// (RulesSearch.jsx). escapeRegExp/createHighlightPattern are module-internal
// helpers — their behavior (literal metachars, case-insensitive + global
// matching) is asserted through highlightText below.
import { describe, it, expect } from 'vitest';
import { highlightText, findRuleMatches } from './ruleSearchUtils';

describe('highlightText', () => {
    it('returns the original text for empty, whitespace, or missing search text', () => {
        expect(highlightText('hello world', '')).toBe('hello world');
        expect(highlightText('hello world', '  ')).toBe('hello world');
        expect(highlightText('hello world', null)).toBe('hello world');
        expect(highlightText('hello world', undefined)).toBe('hello world');
    });

    it('wraps matches in <mark> tags, case-insensitively, preserving original case', () => {
        expect(highlightText('hello world', 'hello'))
            .toBe('<mark class="search-highlight">hello</mark> world');
        expect(highlightText('Hello World', 'hello'))
            .toBe('<mark class="search-highlight">Hello</mark> World');
    });

    it('highlights every occurrence', () => {
        expect(highlightText('hello hello world', 'hello')).toBe(
            '<mark class="search-highlight">hello</mark> ' +
            '<mark class="search-highlight">hello</mark> world'
        );
    });

    it('treats regex metacharacters in the search text literally', () => {
        // Unescaped, /a.b/ would also wrap "axb"; a literal-dot match must not.
        expect(highlightText('a.b axb', 'a.b'))
            .toBe('<mark class="search-highlight">a.b</mark> axb');
    });

    it('folds a smart (curly) apostrophe in the query so it highlights the straight-apostrophe text', () => {
        // Smart punctuation types U+2019 where a typist means 0x27; the data
        // is straight-only, so the folded query pattern must still mark its
        // match (createHighlightPattern folds before escaping).
        expect(highlightText("characters don't suffer", 'don\u2019t'))
            .toBe('characters <mark class="search-highlight">don\'t</mark> suffer');
    });

    it('straight-apostrophe highlighting is unchanged (regression)', () => {
        expect(highlightText("characters don't suffer", "don't"))
            .toBe('characters <mark class="search-highlight">don\'t</mark> suffer');
    });

    it('highlights entity-encoded prose with a literal-punctuation query', () => {
        // Real data shape: descriptions carry "can&#39;t" (367× &#39; in
        // rules.json); the render-safe decode must mark it for the plain
        // query — the DOM shows the decoded apostrophe either way.
        expect(highlightText('you can&#39;t see it', "can't"))
            .toBe('you <mark class="search-highlight">can\'t</mark> see it');
    });

    it('highlights the &quot; class too (same decoder)', () => {
        expect(highlightText('they say &quot;go&quot; now', '"go"'))
            .toBe('they say <mark class="search-highlight">"go"</mark> now');
    });

    it('entity-free highlighting is unchanged by the decode (regression)', () => {
        expect(highlightText('plain text here', 'plain'))
            .toBe('<mark class="search-highlight">plain</mark> text here');
    });
});

describe('findRuleMatches', () => {
    // Mirrors the real /rules/general data shape: one subsection ("Burrow
    // Speed") whose name AND description both contain "burrow"
    const flatRules = [
        { type: 'rule', index: 'movement', name: 'Movement', description: 'How far you can move on foot.' },
        {
            type: 'subsection',
            index: 'burrow-speed',
            name: 'Burrow Speed',
            description: '<p>A creature that has a Burrow Speed can use that speed to move through sand.</p>'
        }
    ];

    it('counts an item once even when both name and description hit (no double-count)', () => {
        const matches = findRuleMatches(flatRules, 'burrow');
        expect(matches).toHaveLength(1);
        expect(matches[0]).toMatchObject({
            index: 1,
            type: 'subsection',
            ruleIndex: 'burrow-speed',
            matchText: 'Burrow Speed'
        });
    });

    it('matches a rule by name only, with the name as matchText', () => {
        const matches = findRuleMatches(
            [{ type: 'rule', index: 'flying', name: 'Flying', description: 'You can fly.' }],
            'flying'
        );
        expect(matches).toEqual([
            { index: 0, type: 'rule', ruleIndex: 'flying', matchText: 'Flying' }
        ]);
    });

    it('strips HTML tags before matching descriptions', () => {
        const flat = [
            { type: 'rule', index: 'swimming', name: 'Swimming', description: '<p>swim and <b>fly</b> through the air</p>' }
        ];
        // The match spans a tag boundary — only succeeds if tags are stripped
        const matches = findRuleMatches(flat, 'swim and fly');
        expect(matches).toHaveLength(1);
        expect(matches[0].matchText).toContain('swim and fly');
    });

    it('uses a description snippet as matchText when only the description hits', () => {
        const matches = findRuleMatches(flatRules, 'sand');
        expect(matches).toHaveLength(1);
        expect(matches[0]).toMatchObject({ ruleIndex: 'burrow-speed', type: 'subsection' });
        expect(matches[0].matchText).toContain('sand');
    });

    it('matches a description-only hit case-insensitively', () => {
        // Restructured from the removed ruleMatchesSearch dead surface: the
        // production matcher must find query text that appears only in a
        // rule's own description, regardless of casing.
        const matches = findRuleMatches(
            [{ type: 'rule', index: 'combat', name: 'Combat', description: 'Rules for fighting' }],
            'FIGHTING'
        );
        expect(matches).toHaveLength(1);
        expect(matches[0]).toMatchObject({ index: 0, type: 'rule', ruleIndex: 'combat' });
        expect(matches[0].matchText).toContain('fighting');
    });

    it('returns [] for empty/whitespace/null search text or a non-match', () => {
        expect(findRuleMatches(flatRules, '')).toEqual([]);
        expect(findRuleMatches(flatRules, '   ')).toEqual([]);
        expect(findRuleMatches(flatRules, null)).toEqual([]);
        expect(findRuleMatches(flatRules, 'zzz-no-such-term')).toEqual([]);
    });

    it('is case-insensitive', () => {
        expect(findRuleMatches(flatRules, 'BURROW')).toHaveLength(1);
    });

    it('folds smart (curly) apostrophes so a U+2019 query matches straight-apostrophe prose', () => {
        // Real data: the rules.json "Travel Pace" description carries
        // "characters don't suffer penalties" (0x27). A smart-punctuation
        // query must reach the SAME match set as the straight form — the
        // fold applies to BOTH sides (query and name/description), so
        // neither side can produce the false negative alone.
        const travelPace = [
            {
                type: 'subsection',
                index: 'travel-pace',
                name: 'Travel Pace',
                description: '<p>Characters in a waterborne vessel choose a pace as normal. The characters don\'t suffer penalties for a fast pace.</p>'
            },
            { type: 'rule', index: 'movement', name: 'Movement', description: 'How far you can move on foot.' }
        ];
        const straight = findRuleMatches(travelPace, "don't");
        const curly = findRuleMatches(travelPace, 'don\u2019t');

        expect(curly).toEqual(straight);
        expect(curly).toHaveLength(1);
        expect(curly[0]).toMatchObject({ type: 'subsection', ruleIndex: 'travel-pace' });
        expect(curly[0].matchText).toContain("don't");
        // The left-single-quote variant folds too.
        expect(findRuleMatches(travelPace, 'don\u2018t')).toEqual(straight);
    });

    it('folds a curly query against a straight-apostrophe NAME side too', () => {
        const matches = findRuleMatches(
            [{ type: 'rule', index: 'melf', name: "Melf's Acid Arrow", description: 'A 2nd-level transmutation spell.' }],
            'Melf\u2019s Acid Arrow'
        );
        expect(matches).toEqual([
            { index: 0, type: 'rule', ruleIndex: 'melf', matchText: "Melf's Acid Arrow" }
        ]);
    });

    it('matches entity-encoded prose with a literal-punctuation query', () => {
        // Real data shape: rules.json descriptions carry "can&#39;t" (367×
        // &#39;, 66× &quot;) — the DOM decodes them on render, so the user
        // SEES "can't"; pre-fix the matcher compared the raw encoded text
        // and false-negatived the literal query (2026-12-13 backlog).
        const flat = [
            { type: 'rule', index: 'flanking', name: 'Flanking', description: '<p>You can&#39;t flank an enemy that has total cover.</p>' },
            { type: 'rule', index: 'movement', name: 'Movement', description: 'How far you can move on foot.' }
        ];
        const matches = findRuleMatches(flat, "can't");
        expect(matches).toHaveLength(1);
        expect(matches[0]).toMatchObject({ ruleIndex: 'flanking', type: 'rule' });
        // The snippet comes from the DECODED text — it shows what the user sees.
        expect(matches[0].matchText).toContain("can't");
    });

    it('matches the &quot; class with a literal double-quote query', () => {
        const matches = findRuleMatches(
            [{ type: 'rule', index: 'quoting', name: 'Quoting', description: '<p>Rules often say &quot;you&quot; must decide.</p>' }],
            '"you"'
        );
        expect(matches).toHaveLength(1);
        expect(matches[0].matchText).toContain('"you"');
    });

    it('counts an item once when the NAME hits literally and the description hits entity-encoded (dedupe holds)', () => {
        // Names carry zero entities in rules.json (plain-text path), the
        // description carries the entity form — both hit one item: still
        // ONE match, no duplicate ▲▼ stop.
        const matches = findRuleMatches(
            [{ type: 'rule', index: 'cover', name: "Can't See It", description: '<p>You can&#39;t attack a target you can&#39;t see.</p>' }],
            "can't"
        );
        expect(matches).toHaveLength(1);
        expect(matches[0]).toMatchObject({ ruleIndex: 'cover', matchText: "Can't See It" });
    });

    it('folds a curly query AND decodes entities together (both normalizations compose)', () => {
        // The two data-side normalizations are independent: entity decode
        // (&#39; → ') then smart-quote fold (curly → straight on the query).
        const travelPace = [
            { type: 'subsection', index: 'travel-pace', name: 'Travel Pace', description: '<p>Characters don&#39;t suffer penalties.</p>' }
        ];
        const straight = findRuleMatches(travelPace, "don't");
        expect(straight).toHaveLength(1);
        expect(findRuleMatches(travelPace, 'don\u2019t')).toEqual(straight);
    });
});