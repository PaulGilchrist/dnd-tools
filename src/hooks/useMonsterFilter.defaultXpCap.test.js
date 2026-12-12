import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Regression for bug-monster-default-xp-cap-hides-cr30 (2026-12-11):
// MONSTER_DEFAULT_FILTER shipped xpMax: 150000 while challengeRatingMax: 30 —
// the six CR-30 monsters (155,000 XP each: Archlich, Godzilla, Jormungandr,
// Tarrasque, Tiamat, Typhon) were excluded from the cold roster (630 of the
// 636 monsters.json entries), and filtering CR 30–30 rendered ZERO cards at
// any CR setting because the XP cap silently contradicted the CR axis. The
// default xpMax now equals the consolidated dataset's max XP (155,000), and
// the '' cleared-input sentinel maps to the same value. Drift-lock pattern
// mirrors Monster2024FilterControls.typeVocabulary.test.jsx (data is the
// ground truth; the default must keep covering it).
// See .opencode/plans/resolved/bug-monster-default-xp-cap-hides-cr30.md.

const DATA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'data');
const readMonsters = () => JSON.parse(readFileSync(resolve(DATA_ROOT, 'monsters.json'), 'utf8'));

const mockGetLocalStorageItem = vi.fn(() => null);
const mockSetLocalStorageItem = vi.fn();

vi.mock('../utils/localStorage', async (importOriginal) => {
    // importOriginal + selective overrides: the REAL sanitizeFilter (and key
    // strings) flow through so hand-mirrored copies can't go stale; only the
    // storage functions are replaced, delegating to the module-scope vi.fn
    // instances the tests drive.
    const actual = await importOriginal();
    return {
        ...actual,
        getLocalStorageItem: (key) => mockGetLocalStorageItem(key),
        setLocalStorageItem: () => mockSetLocalStorageItem(),
    };
});

import { useMonsterFilter, MONSTER_DEFAULT_FILTER } from './useMonsterFilter';
import { parseChallengeRating } from '../utils/monsterUtils';

describe('useMonsterFilter — default XP cap covers the CR-30 slice', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // Tarrasque shape: the canonical CR-30 / 155,000-XP entry the old
    // 150,000 cap hid from the cold roster.
    const createCR30Monster = (overrides = {}) => ({
        index: 'tarrasque',
        name: 'Tarrasque',
        challenge_rating: '30',
        size: 'Gargantuan',
        type: 'Monstrosity',
        xp: 155000,
        bookmarked: false,
        ...overrides,
    });

    it('default xpMax (155,000) covers the CR-30 monsters under pure defaults', () => {
        const { result } = renderHook(() => useMonsterFilter());

        expect(result.current.filter.xpMax).toBe(155000);
        expect(result.current.showMonster(createCR30Monster())).toBe(true);
    });

    it('filters CR 30–30 to the CR-30 slice under the default XP cap', () => {
        // The bug's user scenario: setting both CR bounds to 30 used to
        // render ZERO cards (the XP cap excluded every match); the CR-30
        // slice must now surface through its natural control.
        const { result } = renderHook(() => useMonsterFilter());
        act(() => {
            result.current.updateFilter('challengeRatingMin', 30);
            result.current.updateFilter('challengeRatingMax', 30);
        });

        expect(result.current.showMonster(createCR30Monster())).toBe(true);

        // The adjacent slice stays excluded — the CR bounds still filter.
        const adultRedDragon = createCR30Monster({
            index: 'adult-red-dragon', name: 'Adult Red Dragon',
            challenge_rating: '17', xp: 18000,
        });
        expect(result.current.showMonster(adultRedDragon)).toBe(false);
    });

    it('drift lock: every monsters.json entry passes the default filter (cap >= dataset max XP)', () => {
        // Strongest lock for this bug class: no entry in the consolidated
        // dataset may be hidden by the defaults. If upstream adds a monster
        // above the cap (or above CR 30), this fails and forces the default
        // alignment instead of silently hiding the slice again.
        const { result } = renderHook(() => useMonsterFilter());
        const monsters = readMonsters();

        const hidden = monsters.filter((m) => !result.current.showMonster(m));
        expect(hidden).toEqual([]);

        // ...and the invariant stated directly: the XP cap covers the dataset
        // max XP and the CR bound covers the dataset max CR (fractional CRs
        // like "1/8" are strings — parse with the lane's own parser).
        const maxXP = Math.max(...monsters.map((m) => m.xp));
        const maxCR = Math.max(...monsters.map((m) => parseChallengeRating(m.challenge_rating)));
        expect(MONSTER_DEFAULT_FILTER.xpMax).toBeGreaterThanOrEqual(maxXP);
        expect(MONSTER_DEFAULT_FILTER.challengeRatingMax).toBeGreaterThanOrEqual(maxCR);
    });

    it('locks the bug census: exactly six entries above the old 150,000 cap, all CR 30 / 155,000 XP', () => {
        // The six entries the old default hid — locked so the fix's premise
        // stays auditable against the data (if upstream changes the roster,
        // this fails and the Resolution census must be revisited).
        const overOldCap = readMonsters().filter((m) => m.xp > 150000);

        expect(overOldCap).toHaveLength(6);
        overOldCap.forEach((m) => {
            expect(m.challenge_rating).toBe('30');
            expect(m.xp).toBe(155000);
            expect(m.xp).toBeLessThanOrEqual(MONSTER_DEFAULT_FILTER.xpMax);
        });
        expect(overOldCap.map((m) => m.index).sort()).toEqual(
            ['archlich', 'godzilla', 'jormungandr', 'tarrasque', 'tiamat', 'typhon']
        );
    });
});