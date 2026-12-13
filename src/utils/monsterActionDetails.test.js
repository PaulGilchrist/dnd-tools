// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import {
    buildActionClauses,
    unknownActionFields,
    KNOWN_ACTION_KEYS,
} from './monsterActionDetails';
import {
    withRolledAverage,
    isAlreadyDescribed,
    formatConditionalDamage,
    formatUsage,
} from './monsterActionFormat';

// Unit coverage for both modules lives here on purpose — the MonsterActions / MonsterReactions /
// UsageBadge component tests delegate value formatting and clause building to this file.

describe('withRolledAverage', () => {
    // The convention is verified against the data: floor((count*(faces+1))/2) + modifier reproduces
    // the number in the parentheses in 1009 of the 1013 monster descriptions that carry a
    // damage_dice_primary.
    it.each([
        { label: 'a plain dice expression', dice: '2d6', modifier: undefined, expected: '7 (2d6)' },
        { label: 'a single die (implicit count of 1)', dice: '1d4', modifier: undefined, expected: '2 (1d4)' },
        { label: 'an inline modifier, added to the average', dice: '1d4 + 2', modifier: undefined, expected: '4 (1d4 + 2)' },
        { label: 'a larger inline modifier', dice: '4d12 + 9', modifier: undefined, expected: '35 (4d12 + 9)' },
        { label: 'a passed modifier when the expression has none', dice: '3d4', modifier: 2, expected: '9 (3d4 + 2)' },
        { label: 'a negative passed modifier', dice: '1d8', modifier: -1, expected: '3 (1d8 - 1)' },
        { label: 'a zero modifier as no modifier', dice: '2d6', modifier: 0, expected: '7 (2d6)' },
    ])('$label', ({ dice, modifier, expected }) => {
        expect(withRolledAverage(dice, modifier)).toBe(expected);
    });

    it('returns the expression untouched when it is not NdN', () => {
        expect(withRolledAverage('10')).toBe('10');
        expect(withRolledAverage('')).toBe('');
        expect(withRolledAverage(undefined)).toBe('');
    });
});

describe('isAlreadyDescribed', () => {
    it('is true only when the description contains the value', () => {
        expect(isAlreadyDescribed('reach 5 ft. and more', '5 ft.')).toBe(true);
        expect(isAlreadyDescribed('', 'x')).toBe(false);
        expect(isAlreadyDescribed('some text', '')).toBe(false);
        expect(isAlreadyDescribed('some text', undefined)).toBe(false);
    });
});

describe('formatConditionalDamage', () => {
    it('renders the dice, type and condition', () => {
        expect(formatConditionalDamage({
            dice: '3d4', modifier: 2, damage_type: 'Slashing',
            condition: 'moved 30+ feet straight toward target immediately before the hit',
        })).toBe('or 9 (3d4 + 2) slashing damage if it moved 30+ feet straight toward target immediately before the hit');
    });

    it('omits the condition clause when there is none', () => {
        expect(formatConditionalDamage({ dice: '2d6', damage_type: 'Fire' }))
            .toBe('or 7 (2d6) fire damage');
    });

    it('returns an empty string for an empty object', () => {
        expect(formatConditionalDamage({})).toBe('');
        expect(formatConditionalDamage(null)).toBe('');
    });
});

describe('formatUsage', () => {
    it('passes a bare string through (the 2024 shape)', () => {
        expect(formatUsage('2/Day')).toBe('2/Day');
    });

    // The data uses bare 'long' / 'short' rest tokens; asLabel turns them into printed labels.
    it.each([
        { label: 'a recharge-on-roll object', usage: { type: 'recharge on roll', min_value: 5 }, expected: 'Recharge 5-6' },
        { label: 'a per-day object', usage: { type: 'per day', times: 3 }, expected: '3/Day' },
        { label: 'a long-rest count', usage: { times: 1, rest_types: ['long'] }, expected: '1/Long' },
        { label: 'a long/short rest count', usage: { times: 2, rest_types: ['long', 'short'] }, expected: '2/Long/Short' },
    ])('renders $label', ({ usage, expected }) => {
        expect(formatUsage(usage)).toBe(expected);
    });

    it('returns an empty string for nothing', () => {
        expect(formatUsage(null)).toBe('');
        expect(formatUsage(undefined)).toBe('');
    });
});

describe('buildActionClauses', () => {
    it('returns nothing for a non-object', () => {
        expect(buildActionClauses(null)).toEqual([]);
        expect(buildActionClauses('nope')).toEqual([]);
    });

    it('signs the attack bonus and joins bonus, reach and range', () => {
        const clauses = buildActionClauses({ attack_bonus: 4, reach: '5 ft.', range: '30/120 ft.' });
        expect(clauses[0]).toEqual({ key: 'attack', text: '+4 to hit, reach 5 ft., range 30/120 ft.' });
        expect(buildActionClauses({ attack_bonus: -2 })[0].text).toBe('-2 to hit');
    });

    // bug-monster-action-details-double-plus regression: the spell_attack_bonus clause used to
    // prepend a literal '+' in front of its computed sign, rendering "++14" on 18 real monsters
    // (Archlich, Ancient Gold Dragon...). Pins mirror the attack_bonus contrast test above.
    it('signs the spell attack bonus exactly once', () => {
        expect(buildActionClauses({ spell_attack_bonus: 9 }))
            .toEqual([{ key: 'spell_attack_bonus', text: 'Spell attack: +9' }]);
        expect(buildActionClauses({ spell_attack_bonus: -3 }))
            .toEqual([{ key: 'spell_attack_bonus', text: 'Spell attack: -3' }]);
    });

    it('omits dc_success when it is "none"', () => {
        const clauses = buildActionClauses({ dc_success: 'none', save_dc: 13 });
        expect(clauses.find((c) => c.key === 'dc_success')).toBeUndefined();
    });

    it('joins hit conditions and a secondary condition', () => {
        const clauses = buildActionClauses({ hit_conditions: ['grappled'], secondary_condition: 'prone' });
        expect(clauses[0].text).toBe('On hit: the target has the Grappled and Prone condition');
    });

    it('does not duplicate recharge — UsageBadge owns it', () => {
        const clauses = buildActionClauses({ recharge: 'Recharge 5-6' });
        expect(clauses.find((c) => c.key === 'recharge')).toBeUndefined();
    });

    it('falls back to uses / maxUses when usage formats to nothing', () => {
        expect(buildActionClauses({ uses: 2 })[0].text).toBe('Uses: 2');
        expect(buildActionClauses({ maxUses: 3 })[0].text).toBe('Uses: 3');
        // A usage that renders to empty text must not swallow the machine count.
        expect(buildActionClauses({ usage: '', uses: 2 })[0].text).toBe('Uses: 2');
        expect(buildActionClauses({ usage: {}, uses: 2 })[0].text).toBe('Uses: 2');
    });

    // bug-monster-reactions-usage-sentinel regression: `usage` holds the human-readable printed
    // form while `uses` holds the machine count (999 being its at-will sentinel). When `usage` is
    // present the UsageBadge owns it, so the raw `uses` clause must not fire — it put
    // "Uses: 999" on 33 reaction cards instead of "(At Will)".
    it('suppresses uses / maxUses when usage is present — UsageBadge owns it', () => {
        const clauses = buildActionClauses({ usage: 'At Will', uses: 999, maxUses: 999 });
        expect(clauses.find((c) => c.key === 'uses')).toBeUndefined();
        expect(clauses.find((c) => c.key === 'maxUses')).toBeUndefined();
        expect(clauses.find((c) => c.key === 'usage')).toBeUndefined();
    });

    it('suppresses a described clause by default, and renders it when told not to', () => {
        const action = {
            description: 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target.',
            attack_bonus: 4,
            reach: '5 ft.',
        };
        expect(buildActionClauses(action)).toEqual([]);
        expect(buildActionClauses(action, { skipDescribed: false }))
            .toEqual([{ key: 'attack', text: '+4 to hit, reach 5 ft.' }]);
    });
});

describe('unknownActionFields', () => {
    it('lists every key the dedicated renderers do not handle', () => {
        const fields = unknownActionFields({
            name: 'X',
            description: 'y',
            repeat_save: { condition: 'frightened' },
            hp_threshold_kill: 25,
        });
        expect(fields.map((f) => f.key)).toEqual(['repeat_save', 'hp_threshold_kill']);
        expect(fields[1].value).toBe(25);
    });

    it('skips empty values and empty arrays', () => {
        const fields = unknownActionFields({ a: null, b: '', c: [], d: 0 });
        expect(fields).toHaveLength(1);
        expect(fields[0].value).toBe(0);
    });

    it('returns nothing for a non-object', () => {
        expect(unknownActionFields(null)).toEqual([]);
    });

    // The adapter attaches `renderDescription` as a function. Rendering it put the source text
    // "() => renderHtmlContent(...)" on the page.
    it('skips function values', () => {
        const fields = unknownActionFields({
            name: 'Talon',
            renderDescription: () => '<p>x</p>',
            hp_threshold_kill: 25,
        });
        expect(fields.map((f) => f.key)).toEqual(['hp_threshold_kill']);
    });

    it('knows about every key it claims to handle', () => {
        // Guards against a typo silently turning a known key into a generic one.
        expect(KNOWN_ACTION_KEYS.has('damage_dice_primary')).toBe(true);
        expect(KNOWN_ACTION_KEYS.has('delegates_to')).toBe(true);
    });
});