// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Regression for bug-monster-default-xp-cap-hides-cr30 (2026-12-11):
// MONSTER_DEFAULT_FILTER shipped xpMax: 150000 while challengeRatingMax: 30 —
// the six CR-30 monsters (155,000 XP each: Archlich, Godzilla, Jormungandr,
// Tarrasque, Tiamat, Typhon) were excluded from the cold roster, and filtering
// CR 30–30 rendered ZERO cards because the XP cap silently contradicted the CR
// axis. Sibling coverage (do NOT duplicate here): the default filter shape
// (xpMax: 155000) and the '' cleared-xpMax sentinel are pinned in
// useMonsterFilter.test.js; generic CR-range filtering lives there too. This
// file locks what only it can: the CR-30 user scenario end-to-end and a
// dataset drift lock against monsters.json (pattern mirrors
// Monster2024FilterControls.typeVocabulary.test.jsx — data is the ground
// truth). See .opencode/plans/resolved/bug-monster-default-xp-cap-hides-cr30.md.

const DATA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'data');
const readMonsters = () => JSON.parse(readFileSync(resolve(DATA_ROOT, 'monsters.json'), 'utf8'));

vi.mock('../utils/localStorage', async (importOriginal) => {
    // importOriginal + no-op storage overrides: the REAL sanitizeFilter (and
    // key strings) flow through, and the hook deterministically starts from
    // the defaults with nothing persisted back to storage.
    const actual = await importOriginal();
    return {
        ...actual,
        getLocalStorageItem: () => null,
        setLocalStorageItem: () => {},
    };
});

import { useMonsterFilter, MONSTER_DEFAULT_FILTER } from './useMonsterFilter';
import { parseChallengeRating } from '../utils/monsterUtils';

describe('useMonsterFilter — default XP cap covers the CR-30 slice', () => {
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

    it('shows the CR-30 slice under pure defaults AND when both CR bounds are set to 30', () => {
        const { result } = renderHook(() => useMonsterFilter());

        // Cold roster: the canonical CR-30 entry is visible under defaults.
        expect(result.current.showMonster(createCR30Monster())).toBe(true);

        // The bug's user scenario: CR 30–30 used to render ZERO cards (the
        // XP cap excluded every match); the CR-30 slice must now surface
        // through its natural control.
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

    it('drift lock: every monsters.json entry passes the default filter (cap >= dataset max XP/CR)', () => {
        // Strongest lock for this bug class: no entry in the consolidated
        // dataset may be hidden by the defaults. If upstream adds a monster
        // above the cap (or above CR 30), this fails and forces the default
        // alignment instead of silently hiding the slice again.
        const { result } = renderHook(() => useMonsterFilter());
        const monsters = readMonsters();

        // Guard against a vacuous pass if the dataset read is ever emptied.
        expect(monsters.length).toBeGreaterThan(0);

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
});
