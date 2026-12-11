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

describe('withRolledAverage', () => {
    // The convention is verified against the data: floor((count*(faces+1))/2) + modifier reproduces
    // the number in the parentheses in 1009 of the 1013 monster descriptions that carry a
    // damage_dice_primary.
    it('averages a plain dice expression', () => {
        expect(withRolledAverage('2d6')).toBe('7 (2d6)');
        expect(withRolledAverage('1d4')).toBe('2 (1d4)');
        expect(withRolledAverage('1d8')).toBe('4 (1d8)');
    });

    it('keeps an inline modifier and adds it to the average', () => {
        expect(withRolledAverage('1d4 + 2')).toBe('4 (1d4 + 2)');
        expect(withRolledAverage('4d12 + 9')).toBe('35 (4d12 + 9)');
    });

    it('applies a passed modifier when the expression has none', () => {
        expect(withRolledAverage('3d4', 2)).toBe('9 (3d4 + 2)');
        expect(withRolledAverage('1d8', -1)).toBe('3 (1d8 - 1)');
    });

    it('treats a zero or absent modifier as no modifier', () => {
        expect(withRolledAverage('2d6', 0)).toBe('7 (2d6)');
        expect(withRolledAverage('2d6', undefined)).toBe('7 (2d6)');
    });

    it('returns the expression untouched when it is not NdN', () => {
        expect(withRolledAverage('10')).toBe('10');
        expect(withRolledAverage('')).toBe('');
        expect(withRolledAverage(undefined)).toBe('');
    });
});

describe('isAlreadyDescribed', () => {
    it('is true when the description contains the value', () => {
        expect(isAlreadyDescribed('reach 5 ft. and more', '5 ft.')).toBe(true);
    });

    it('is false for a missing description or value', () => {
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

    it('renders a recharge-on-roll object', () => {
        expect(formatUsage({ type: 'recharge on roll', min_value: 5 })).toBe('Recharge 5-6');
    });

    it('renders a per-day object', () => {
        expect(formatUsage({ type: 'per day', times: 3 })).toBe('3/Day');
    });

    // The data uses bare 'long' / 'short' tokens.
    it('names the rest types when present', () => {
        expect(formatUsage({ times: 1, rest_types: ['long'] })).toBe('1/Long');
        expect(formatUsage({ times: 2, rest_types: ['long', 'short'] })).toBe('2/Long/Short');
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

    it('builds an attack clause from bonus, reach and range', () => {
        const clauses = buildActionClauses({ attack_bonus: 4, reach: '5 ft.', range: '30/120 ft.' });
        expect(clauses[0]).toEqual({ key: 'attack', text: '+4 to hit, reach 5 ft., range 30/120 ft.' });
    });

    it('signs a negative attack bonus', () => {
        const clauses = buildActionClauses({ attack_bonus: -2 });
        expect(clauses[0].text).toBe('-2 to hit');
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

    it('falls back to uses / maxUses when there is no usage object', () => {
        expect(buildActionClauses({ uses: 2 })[0].text).toBe('Uses: 2');
        expect(buildActionClauses({ maxUses: 3 })[0].text).toBe('Uses: 3');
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

    it('still renders uses when usage formats to nothing', () => {
        expect(buildActionClauses({ usage: '', uses: 2 })[0].text).toBe('Uses: 2');
        expect(buildActionClauses({ usage: {}, uses: 2 })[0].text).toBe('Uses: 2');
    });

    it('suppresses a clause the description already states', () => {
        const action = {
            description: 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target.',
            attack_bonus: 4,
            reach: '5 ft.',
        };
        expect(buildActionClauses(action)).toEqual([]);
    });

    it('can be told not to suppress', () => {
        const action = { description: 'reach 5 ft.', reach: '5 ft.' };
        expect(buildActionClauses(action, { skipDescribed: false })).toHaveLength(1);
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