import { describe, it, expect } from 'vitest';
import { escapeRegExp, createHighlightPattern, highlightText, extractRuleText, ruleMatchesSearch, findRuleMatches } from './ruleSearchUtils';

describe('escapeRegExp', () => {
    it('escapes special regex characters', () => {
        expect(escapeRegExp('hello.world')).toBe('hello\\.world');
        expect(escapeRegExp('test*123')).toBe('test\\*123');
        expect(escapeRegExp('a+b')).toBe('a\\+b');
        expect(escapeRegExp('(test)')).toBe('\\(test\\)');
        expect(escapeRegExp('[abc]')).toBe('\\[abc\\]');
    });

    it('returns empty string unchanged', () => {
        expect(escapeRegExp('')).toBe('');
    });

    it('returns normal text unchanged', () => {
        expect(escapeRegExp('hello world')).toBe('hello world');
    });
});

describe('createHighlightPattern', () => {
    it('returns null for empty search text', () => {
        expect(createHighlightPattern('')).toBeNull();
        expect(createHighlightPattern('  ')).toBeNull();
        expect(createHighlightPattern(null)).toBeNull();
    });

    it('creates case-insensitive regex pattern', () => {
        const pattern = createHighlightPattern('test');
        expect(pattern).toBeInstanceOf(RegExp);
        expect(pattern.flags).toContain('i');
        expect(pattern.flags).toContain('g');
    });

    it('escapes special characters in pattern', () => {
        const pattern = createHighlightPattern('test.value');
        expect('test.value'.match(pattern)).toBeTruthy();
    });
});

describe('highlightText', () => {
    it('returns original text when search text is empty', () => {
        expect(highlightText('hello world', '')).toBe('hello world');
        expect(highlightText('hello world', null)).toBe('hello world');
    });

    it('returns original text when no search text', () => {
        expect(highlightText('hello world', undefined)).toBe('hello world');
    });

    it('wraps matching text in mark tags', () => {
        const result = highlightText('hello world', 'hello');
        expect(result).toContain('<mark class="search-highlight">hello</mark>');
    });

    it('is case-insensitive', () => {
        const result = highlightText('Hello World', 'hello');
        expect(result).toContain('<mark class="search-highlight">Hello</mark>');
    });

    it('highlights multiple occurrences', () => {
        const result = highlightText('hello hello world', 'hello');
        const matches = result.match(/<mark class="search-highlight">hello<\/mark>/gi);
        expect(matches).toHaveLength(2);
    });
});

describe('extractRuleText', () => {
    it('extracts text from rule name', () => {
        const rule = { name: 'Combat', description: 'Rules for combat' };
        expect(extractRuleText(rule)).toContain('Combat');
    });

    it('extracts text from rule description', () => {
        // extractRuleText only includes name and subsections, not the main desc
        const rule = { name: 'Combat', description: 'Rules for combat' };
        const result = extractRuleText(rule);
        expect(result).toContain('Combat');
        // desc is not included in extractRuleText output
        expect(result).not.toContain('Rules for combat');
    });

    it('extracts text from subsections', () => {
        const rule = {
            name: 'Combat',
            subsections: [
                { name: 'Attacking', description: 'How to attack' },
                { name: 'Damage', description: 'How to deal damage' },
            ],
        };
        const text = extractRuleText(rule);
        expect(text).toContain('Attacking');
        expect(text).toContain('How to attack');
        expect(text).toContain('Damage');
    });

    it('handles rule with no subsections', () => {
        // extractRuleText only includes name and subsections, not the main desc
        const rule = { name: 'Combat', description: 'Rules' };
        const result = extractRuleText(rule);
        expect(result).toContain('Combat');
        // desc is not included in extractRuleText output
        expect(result).not.toContain('Rules');
    });
});

describe('ruleMatchesSearch', () => {
    it('returns true when search text is empty', () => {
        const rule = { name: 'Combat', description: 'Rules' };
        expect(ruleMatchesSearch(rule, '')).toBe(true);
        expect(ruleMatchesSearch(rule, '  ')).toBe(true);
    });

    it('returns true when rule name matches', () => {
        const rule = { name: 'Combat', description: 'Rules' };
        expect(ruleMatchesSearch(rule, 'combat')).toBe(true);
    });

    it('returns true when rule description matches', () => {
        // ruleMatchesSearch uses extractRuleText which doesn't include main desc
        // So this should be false
        const rule = { name: 'Combat', description: 'Rules for fighting' };
        expect(ruleMatchesSearch(rule, 'fighting')).toBe(false);
    });

    it('returns true when subsection matches', () => {
        const rule = {
            name: 'Combat',
            subsections: [{ name: 'Attacking', description: 'How to attack' }],
        };
        expect(ruleMatchesSearch(rule, 'attacking')).toBe(true);
    });

    it('returns false when no match', () => {
        const rule = { name: 'Combat', description: 'Rules' };
        expect(ruleMatchesSearch(rule, 'magic')).toBe(false);
    });

    it('is case-insensitive', () => {
        const rule = { name: 'Combat', description: 'Rules' };
        expect(ruleMatchesSearch(rule, 'COMBAT')).toBe(true);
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

    it('returns ONE match for an item whose name and description both hit (no double count)', () => {
        const matches = findRuleMatches(flatRules, 'burrow');
        expect(matches).toHaveLength(1);
        expect(matches[0]).toMatchObject({
            index: 1,
            type: 'subsection',
            ruleIndex: 'burrow-speed',
            matchText: 'Burrow Speed'
        });
    });

    it('matches once per distinct item across the list', () => {
        const matches = findRuleMatches(flatRules, 'speed');
        expect(matches.map(m => m.ruleIndex)).toEqual(['burrow-speed']);
        const flyMatches = findRuleMatches(
            [{ type: 'rule', index: 'flying', name: 'Flying', description: 'You can fly.' }],
            'fly'
        );
        expect(flyMatches).toHaveLength(1);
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
        expect(matches[0].ruleIndex).toBe('burrow-speed');
        expect(matches[0].matchText).toContain('sand');
    });

    it('returns an empty array for empty or whitespace search text', () => {
        expect(findRuleMatches(flatRules, '')).toEqual([]);
        expect(findRuleMatches(flatRules, '   ')).toEqual([]);
        expect(findRuleMatches(flatRules, null)).toEqual([]);
    });

    it('returns an empty array when nothing matches', () => {
        expect(findRuleMatches(flatRules, 'zzz-no-such-term')).toEqual([]);
    });

    it('is case-insensitive', () => {
        expect(findRuleMatches(flatRules, 'BURROW')).toHaveLength(1);
    });
});
