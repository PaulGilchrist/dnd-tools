// @maintained-by-ai 2026-12-13
/**
 * Lore-taxonomy ENTITY coverage gate for bug-monster-lore-coverage-gap (2026-12-13):
 * the Monster Lore lane covers the consolidated bestiary through TWO dnd-tools-owned
 * taxonomy files — public/data/monster-types.json (per-type `monsters` arrays, rendered
 * as a group's "Monsters without Subtype" list) and public/data/monster-subtypes.json
 * (subtype `monsters` arrays). They are ABSENT from scripts/sync-data.mjs MANIFEST, so
 * upstream bestiary growth in monsters.json (the synced 636-entry list) lands here with
 * NO gate: at filing, 160 monsters (25%) — goblin, bugbear, black-pudding, archlich,
 * swarm-of-quippers, … — were referenced by neither file, silently no-op'ing their lore
 * deep links while rendering fine in Monster Search.
 *
 * This sweep locks the fix: every monsters.json index must be reachable through the REAL
 * grouping derivation (groupSubtypesByType — the same function MonsterLore renders and
 * deep-links against, so a reference that resolves to no monster still fails the gate).
 * A future upstream addition that no taxonomy array claims fails LOUDLY here instead of
 * re-opening the silent gap. Sibling coverage (do NOT duplicate here): field-level
 * reachability is scripts/check-data-coverage.mjs; art files are monsterImages.test.js;
 * the default-filter roster is useMonsterFilter.defaultXpCap.test.js.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { groupSubtypesByType } from './monsterGrouping';

// src/utils/ → repo root (same DATA_ROOT pattern as monsterImages.test.js — recount the
// `..` depth if this file ever moves; readFileSync below fails loudly on a wrong depth,
// and the roster-size assertions keep the sweep from passing vacuously).
const DATA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'data');
const readJson = (name) => JSON.parse(readFileSync(resolve(DATA_ROOT, name), 'utf8'));

const monsters = readJson('monsters.json');
const monsterTypes = readJson('monster-types.json');
const monsterSubtypes = readJson('monster-subtypes.json');

// The covered set exactly as the lane sees it: subtype monster lists (Phase 1) +
// each type group's monstersWithoutSubtype (Phase 2) — indices only survive if
// they resolve against monsters.json through the real grouping function.
const coveredIndices = () => {
    const groups = groupSubtypesByType(monsterSubtypes, monsters, monsterTypes);
    const covered = new Set();
    for (const group of groups) {
        for (const subtype of group.subtypes || []) {
            for (const monster of subtype.monsters || []) covered.add(monster.index);
        }
        for (const monster of group.monstersWithoutSubtype || []) covered.add(monster.index);
    }
    return covered;
};

describe('monster lore taxonomy covers the consolidated bestiary', () => {
    it('drift gate: every monsters.json index is reachable in the lore grouping', () => {
        // Non-vacuity guards: a wrong DATA_ROOT depth or an emptied read must fail
        // loudly instead of letting the sweep pass on zero rows.
        expect(Array.isArray(monsters)).toBe(true);
        expect(monsters.length).toBeGreaterThan(600);
        expect(monsterTypes.length).toBeGreaterThan(0);
        expect(monsterSubtypes.length).toBeGreaterThan(0);

        const covered = coveredIndices();
        expect(covered.size).toBeGreaterThan(0);

        // The failure message IS the work order: the offending indices, verbatim.
        const missing = monsters
            .filter((monster) => !covered.has(monster.index))
            .map((monster) => monster.index);
        expect(missing).toEqual([]);
    });

    it('placement lock: the base aarakocra monster lives in the Aarakocra subtype, not orphaned', () => {
        // The bug-file census's signature gap: the Aarakocra subtype listed only the
        // two custom Elemental variants while the base aarakocra (humanoid, CR 0.25)
        // was referenced by nothing. The fold is the sanctioned placement — lock it so
        // a future taxonomy rewrite cannot re-orphan the base monster while the
        // sweep above still passes via some other reference.
        const aarakocraSubtype = monsterSubtypes.find((subtype) => subtype.index === 'aarakocra');
        expect(aarakocraSubtype, 'the Aarakocra subtype must exist').toBeDefined();
        expect(aarakocraSubtype.monsters).toContain('aarakocra');
    });

    it('placement lock: Swarm is a first-class lore type (monster search has offered it since 2026-12-11)', () => {
        // MONSTER_TYPE_OPTIONS in monsterFilterOptions.js offers Swarm as a search
        // filter; lore must agree. Lock the type entry itself (the sweep above would
        // also fail if its monsters array lost coverage, but this names the group).
        const swarmType = monsterTypes.find((type) => type.index === 'swarm');
        expect(swarmType, 'monster-types.json must carry a swarm type entry').toBeDefined();
        expect(swarmType.name).toBe('Swarm');
        expect(swarmType.monsters.length).toBeGreaterThan(0);
    });
});
