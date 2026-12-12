import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Mutable state objects so tests can change hook return values
const mockSpellsState = { data: [], loading: false, error: null };
const mockFeatsState = { data: [], loading: false, error: null };
const mockRacesState = { data: [], loading: false, error: null };
const mockClassesState = { data: [], loading: false, error: null };
const mockMonstersState = { data: [], loading: false, error: null };
const mockMagicItemsState = { data: [], loading: false, error: null };
const mockEquipmentState = { data: [], loading: false, error: null };
const mockBackgroundsState = { data: [], loading: false, error: null };
const mockWeaponMasteryState = { data: [], loading: false, error: null };
const mockManeuversState = { data: [], loading: false, error: null };
const mockConditionsState = { data: [], loading: false, error: null };
const mockFightingStylesState = { data: [], loading: false, error: null };
const mockRuleVersionState = { ruleVersion: '5e', setRuleVersion: vi.fn() };

// The hook asks useVersionedData for FOUR entities (spells/feats/races/classes)
// — dispatch the fixture by entity so version-scoped datasets can be seeded
// per entity (the ACTIVE version's roster under the mocked rule version).
vi.mock('./useVersionedData', () => ({
    useVersionedData: vi.fn((entity) => ({
        spells: mockSpellsState,
        feats: mockFeatsState,
        races: mockRacesState,
        classes: mockClassesState,
    }[entity])),
}));

vi.mock('../data/dataServiceHooks', () => ({
    useMonsters: vi.fn(() => mockMonstersState),
    useMagicItems: vi.fn(() => mockMagicItemsState),
    useEquipment: vi.fn(() => mockEquipmentState),
    useConditions: vi.fn(() => mockConditionsState),
    useFightingStyles: vi.fn(() => mockFightingStylesState),
    use2024Backgrounds: vi.fn(() => mockBackgroundsState),
    useWeaponMastery2024: vi.fn(() => mockWeaponMasteryState),
    use2024Maneuvers: vi.fn(() => mockManeuversState),
}));

vi.mock('../context/RuleVersionContext', () => ({
    useRuleVersion: vi.fn(() => mockRuleVersionState),
}));

import { useSearchIndex, rankMatches } from './useSearchIndex';

describe('useSearchIndex', () => {
    beforeEach(() => {
        mockRuleVersionState.ruleVersion = '5e';
        mockSpellsState.data = [];
        mockFeatsState.data = [];
        mockRacesState.data = [];
        mockClassesState.data = [];
        mockMonstersState.data = [];
        mockMagicItemsState.data = [];
        mockEquipmentState.data = [];
        mockBackgroundsState.data = [];
        mockWeaponMasteryState.data = [];
        mockManeuversState.data = [];
        mockConditionsState.data = [];
        mockFightingStylesState.data = [];
    });

    describe('deep-link paths', () => {
        it('includes ?index= in spell entry paths', () => {
            mockSpellsState.data = [{ index: 'fireball', name: 'Fireball' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Spell',
                name: 'Fireball',
                path: '/spells?index=fireball',
            });
        });

        it('includes ?index= in monster entry paths', () => {
            mockMonstersState.data = [{ index: 'adult-black-dragon', name: 'Adult Black Dragon' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Monster',
                name: 'Adult Black Dragon',
                path: '/monsters/search?index=adult-black-dragon',
            });
        });

        it('includes ?index= in magic item entry paths', () => {
            mockMagicItemsState.data = [{ index: 'rope_of_climbing', name: 'Rope of Climbing' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Magic item',
                name: 'Rope of Climbing',
                path: '/magic-items?index=rope_of_climbing',
            });
        });

        it('includes ?index= in equipment entry paths', () => {
            mockEquipmentState.data = [{ index: 'longsword', name: 'Longsword' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Equipment',
                name: 'Longsword',
                path: '/equipment-items?index=longsword',
            });
        });

        it('never emits bare lane routes without ?index= for any entry type', () => {
            mockSpellsState.data = [{ index: 'fireball', name: 'Fireball' }];
            mockMonstersState.data = [{ index: 'adult-black-dragon', name: 'Adult Black Dragon' }];
            mockMagicItemsState.data = [{ index: 'rope_of_climbing', name: 'Rope of Climbing' }];
            mockEquipmentState.data = [{ index: 'longsword', name: 'Longsword' }];
            mockFeatsState.data = [{ index: 'actor', name: 'Actor' }];
            mockRacesState.data = [{ index: 'dragonborn', name: 'Dragonborn' }];
            mockClassesState.data = [{ index: 'cleric', name: 'Cleric' }];
            mockBackgroundsState.data = [{ index: 'acolyte', name: 'Acolyte' }];
            mockManeuversState.data = [{ name: 'Ambush' }];
            mockWeaponMasteryState.data = [{ name: 'Cleave' }];
            mockConditionsState.data = [{ index: 'blinded', name: 'Blinded' }];
            mockFightingStylesState.data = [{ name: 'Archery' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toHaveLength(12);
            result.current.results.forEach((entry) => {
                expect(entry.path).toMatch(/\?index=.+/);
            });
        });
    });

    describe('rules-lane deep-link paths', () => {
        it('indexes backgrounds with the 2024 lane path and index-based id', () => {
            mockBackgroundsState.data = [{ index: 'acolyte', name: 'Acolyte' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Background',
                name: 'Acolyte',
                path: '/2024/rules/backgrounds?index=acolyte',
            });
        });

        it('indexes 5e feats on the feat index under the 5e lane path', () => {
            mockFeatsState.data = [{ index: 'actor', name: 'Actor' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Feat',
                name: 'Actor',
                path: '/rules/feats?index=actor',
            });
        });

        it('indexes races on slugify(index) under 5e', () => {
            mockRacesState.data = [{ index: 'half-elf', name: 'Half-Elf' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Race',
                name: 'Half-Elf',
                path: '/rules/races?index=half-elf',
            });
        });

        it('indexes classes on the class index under the unified lane path', () => {
            mockClassesState.data = [{ index: 'cleric', name: 'Cleric' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Class',
                name: 'Cleric',
                path: '/rules/classes?index=cleric',
            });
        });

        it('indexes maneuvers on slugify(name) — the data carries no index field', () => {
            mockManeuversState.data = [{ name: 'Disarming Attack' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Maneuver',
                name: 'Disarming Attack',
                path: '/2024/rules/maneuvers?index=disarming-attack',
            });
        });

        it('indexes weapon masteries on slugify(name), mirroring the lane\'s DOM ids', () => {
            // The palette param must equal the lane's DOM id — WeaponMastery2024.jsx
            // renders id={slugify(name)}. Single-word and multi-word forms: the
            // latter locks hyphen-joining of spaces (all 8 current names are
            // single-word, so the multi-word case is the discriminating one).
            mockWeaponMasteryState.data = [{ name: 'Cleave' }, { name: 'Great Cleave' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Weapon mastery',
                name: 'Cleave',
                path: '/2024/rules/weapon-mastery?index=cleave',
            });
            expect(result.current.results).toContainEqual({
                type: 'Weapon mastery',
                name: 'Great Cleave',
                path: '/2024/rules/weapon-mastery?index=great-cleave',
            });
        });

        it('indexes conditions on the condition index under the rules lane path', () => {
            mockConditionsState.data = [{ index: 'blinded', name: 'Blinded' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Condition',
                name: 'Blinded',
                path: '/rules/conditions?index=blinded',
            });
        });

        it('indexes fighting styles on slugify(name), mirroring the lane\'s DOM ids', () => {
            // The palette param must equal the lane's DOM id — FightingStyles.jsx
            // renders id={slugify(name)}. Single-word and multi-word forms: the
            // latter locks hyphen-joining of spaces ("Blind Fighting").
            mockFightingStylesState.data = [{ name: 'Archery' }, { name: 'Blind Fighting' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Fighting style',
                name: 'Archery',
                path: '/rules/fighting-styles?index=archery',
            });
            expect(result.current.results).toContainEqual({
                type: 'Fighting style',
                name: 'Blind Fighting',
                path: '/rules/fighting-styles?index=blind-fighting',
            });
        });
    });

    describe('slug-derived ids mirror the lane keying', () => {
        it('keys 2024 races on slugifyRaceName(name) — the data carries no index field', () => {
            mockRuleVersionState.ruleVersion = '2024';
            mockRacesState.data = [{ name: 'Goliath' }, { name: 'Half Elf' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Race',
                name: 'Goliath',
                path: '/rules/races?index=goliath',
            });
            expect(result.current.results).toContainEqual({
                type: 'Race',
                name: 'Half Elf',
                path: '/rules/races?index=half-elf',
            });
        });

        it('keys 2024 feats on slugify(name) — the lane renders cards on the slug (Feat2024.jsx)', () => {
            mockRuleVersionState.ruleVersion = '2024';
            mockFeatsState.data = [{ name: 'Ability Score Improvement' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Feat',
                name: 'Ability Score Improvement',
                path: '/rules/feats?index=ability-score-improvement',
            });
        });

        it('keys 5e races on slugify(index) even when the index is not slug-stable', () => {
            mockRuleVersionState.ruleVersion = '5e';
            mockRacesState.data = [{ index: 'half-orc', name: 'Half-Orc' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Race',
                name: 'Half-Orc',
                path: '/rules/races?index=half-orc',
            });
        });
    });

    describe('version scoping', () => {
        it('indexes only the ACTIVE version dataset: a 2024-only race is unsearchable under 5e', () => {
            // 5e roster (no Goliath — version-exclusive per the races data quirk)
            mockRuleVersionState.ruleVersion = '5e';
            mockRacesState.data = [
                { index: 'dragonborn', name: 'Dragonborn' },
                { index: 'half-elf', name: 'Half-Elf' },
            ];

            const { result } = renderHook(() => useSearchIndex('goliath'));

            expect(result.current.results).toHaveLength(0);
        });

        it('indexes a 2024-only race under 2024 with the slugified-name id', () => {
            mockRuleVersionState.ruleVersion = '2024';
            mockRacesState.data = [
                { name: 'Aasimar' },
                { name: 'Goliath' },
            ];

            const { result } = renderHook(() => useSearchIndex('goliath'));

            expect(result.current.results).toEqual([
                { type: 'Race', name: 'Goliath', path: '/rules/races?index=goliath' },
            ]);
        });

        it('a 2024-only feat is unsearchable under 5e and searchable under 2024', () => {
            mockRuleVersionState.ruleVersion = '5e';
            mockFeatsState.data = [{ index: 'actor', name: 'Actor' }];

            const under5e = renderHook(() => useSearchIndex('boon of fate'));
            expect(under5e.result.current.results).toHaveLength(0);

            mockRuleVersionState.ruleVersion = '2024';
            mockFeatsState.data = [{ index: 'boon-of-fate', name: 'Boon of Fate' }];

            const under2024 = renderHook(() => useSearchIndex('boon of fate'));
            expect(under2024.result.current.results).toContainEqual({
                type: 'Feat',
                name: 'Boon of Fate',
                path: '/rules/feats?index=boon-of-fate',
            });
        });

        it('switching the mocked rule version re-derives race/feat keys (live version swap)', () => {
            // Same component instance, version flipped between renders: the
            // 2024 roster's Goliath appears only under 2024.
            mockRuleVersionState.ruleVersion = '2024';
            mockRacesState.data = [{ name: 'Goliath' }];
            const { result } = renderHook(() => useSearchIndex('goliath'));
            expect(result.current.results).toHaveLength(1);

            mockRuleVersionState.ruleVersion = '5e';
            mockRacesState.data = [{ index: 'human', name: 'Human' }];

            const { result: second } = renderHook(() => useSearchIndex('goliath'));
            expect(second.current.results).toHaveLength(0);
        });
    });

    describe('equipment version scoping', () => {
        // The palette must mirror the equipment LANE's roster: the shared
        // equipment dataset is gated through the lane's own predicate
        // (filterByRuleVersion — Tools exempt), so the two same-named
        // "Potion of healing" variants never render as indistinguishable
        // rows, and a result never opens a VersionGatedContentNotice dead end.
        const potionPair = [
            { index: 'potion-of-healing-5e', name: 'Potion of healing', equipment_category: 'Adventuring Gear', rules: '5e' },
            { index: 'potion-of-healing-2024', name: 'Potion of healing', equipment_category: 'Adventuring Gear', rules: '2024' },
        ];

        it('indexes exactly ONE "Potion of healing" under 5e — the 5e variant', () => {
            mockRuleVersionState.ruleVersion = '5e';
            mockEquipmentState.data = [...potionPair, { index: 'longsword', name: 'Longsword' }];

            const { result } = renderHook(() => useSearchIndex('potion of healing'));

            expect(result.current.results).toEqual([
                { type: 'Equipment', name: 'Potion of healing', path: '/equipment-items?index=potion-of-healing-5e' },
            ]);
            expect(result.current.totalMatches).toBe(1);
        });

        it('indexes exactly ONE "Potion of healing" under 2024 — the 2024 variant', () => {
            mockRuleVersionState.ruleVersion = '2024';
            mockEquipmentState.data = [...potionPair, { index: 'longsword', name: 'Longsword' }];

            const { result } = renderHook(() => useSearchIndex('potion of healing'));

            expect(result.current.results).toEqual([
                { type: 'Equipment', name: 'Potion of healing', path: '/equipment-items?index=potion-of-healing-2024' },
            ]);
            expect(result.current.totalMatches).toBe(1);
        });

        it('indexes 2024-tagged Tools under BOTH versions (the predicate\'s carve-out)', () => {
            // Real-data shape: 33 of the 34 "2024"-tagged equipment entries
            // are Tools and must stay indexed under either rule version.
            // Query note: "thieves" (not "thieves tools") — the matcher does
            // NOT strip apostrophes, so the full name is only reachable via
            // a query that carries the apostrophe or a substring of it.
            const thievesTools = { index: 'thieves-tools', name: "Thieves' Tools", equipment_category: 'Tools', rules: '2024' };

            mockEquipmentState.data = [thievesTools];

            mockRuleVersionState.ruleVersion = '5e';
            const under5e = renderHook(() => useSearchIndex('thieves'));
            expect(under5e.result.current.results).toEqual([
                { type: 'Equipment', name: "Thieves' Tools", path: '/equipment-items?index=thieves-tools' },
            ]);

            mockRuleVersionState.ruleVersion = '2024';
            const under2024 = renderHook(() => useSearchIndex('thieves'));
            expect(under2024.result.current.results).toEqual([
                { type: 'Equipment', name: "Thieves' Tools", path: '/equipment-items?index=thieves-tools' },
            ]);
        });

        it('indexes untagged equipment under BOTH versions', () => {
            mockEquipmentState.data = [{ index: 'longsword', name: 'Longsword' }];

            mockRuleVersionState.ruleVersion = '5e';
            const under5e = renderHook(() => useSearchIndex('longsword'));
            expect(under5e.result.current.results).toEqual([
                { type: 'Equipment', name: 'Longsword', path: '/equipment-items?index=longsword' },
            ]);

            mockRuleVersionState.ruleVersion = '2024';
            const under2024 = renderHook(() => useSearchIndex('longsword'));
            expect(under2024.result.current.results).toEqual([
                { type: 'Equipment', name: 'Longsword', path: '/equipment-items?index=longsword' },
            ]);
        });
    });

    describe('equipment version scoping — real-data roster parity', () => {
        // Drift lock (the useMonsterFilter.defaultXpCap.test.js pattern): the
        // palette's equipment contribution must equal the lane's rendered
        // roster under EITHER version — 289 of the 290 equipment.json entries
        // (290 minus the ONE inactive same-named potion variant), with the 33
        // 2024-tagged Tools retained under both. Data is the ground truth;
        // if upstream changes the roster this fails and forces a revisit.
        const DATA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'data');
        const readEquipment = () => JSON.parse(readFileSync(resolve(DATA_ROOT, 'equipment.json'), 'utf8'));

        it.each([
            ['5e', 'potion-of-healing-5e'],
            ['2024', 'potion-of-healing-2024'],
        ])('contributes 289 entries under %s with exactly one potion (%s) and the Tools carve-out', (version, potionIndex) => {
            const equipment = readEquipment();
            mockRuleVersionState.ruleVersion = version;
            mockEquipmentState.data = equipment;

            const { result } = renderHook(() => useSearchIndex('', 1000));

            const indexed = result.current.results.filter((e) => e.type === 'Equipment');
            expect(indexed).toHaveLength(289);
            expect(indexed.filter((e) => e.name === 'Potion of healing')).toEqual([
                { type: 'Equipment', name: 'Potion of healing', path: `/equipment-items?index=${potionIndex}` },
            ]);

            // The 33 2024-tagged Tools stay indexed under BOTH versions.
            const tools2024 = equipment.filter((i) => i.rules === '2024' && i.equipment_category === 'Tools');
            expect(tools2024).toHaveLength(33);
            tools2024.forEach((item) => {
                expect(indexed).toContainEqual({
                    type: 'Equipment', name: item.name, path: `/equipment-items?index=${item.index}`,
                });
            });
        });
    });

    describe('shared datasets', () => {
        it('dedupes the duplicate-index Exhaustion conditions to a single result', () => {
            // conditions.json carries TWO entries sharing index "exhaustion"
            // (5e/2024 variants). Showing both would collide as React keys
            // (same type+name+path) — the lane resolves the active variant.
            mockConditionsState.data = [
                { index: 'exhaustion', name: 'Exhaustion', rules: '5e' },
                { index: 'exhaustion', name: 'Exhaustion', rules: '2024' },
                { index: 'blinded', name: 'Blinded' },
            ];

            const { result } = renderHook(() => useSearchIndex('exhaustion'));

            expect(result.current.results).toEqual([
                { type: 'Condition', name: 'Exhaustion', path: '/rules/conditions?index=exhaustion' },
            ]);
            expect(result.current.totalMatches).toBe(1);
        });

        it('indexes shared datasets (conditions/fighting styles) under both versions', () => {
            mockConditionsState.data = [{ index: 'blinded', name: 'Blinded' }];
            mockFightingStylesState.data = [{ name: 'Archery' }];

            mockRuleVersionState.ruleVersion = '5e';
            const under5e = renderHook(() => useSearchIndex(''));
            expect(under5e.result.current.results).toHaveLength(2);

            mockRuleVersionState.ruleVersion = '2024';
            const under2024 = renderHook(() => useSearchIndex(''));
            expect(under2024.result.current.results).toHaveLength(2);
        });
    });

    describe('tie-break order with rules datasets', () => {
        it('appends rules datasets AFTER the filter lanes so existing tie-breaks hold', () => {
            // "acolyte" matches an exact monster AND an exact background (same
            // tier 0). The filter-lane dataset order must win the tie-break:
            // Monster Acolyte (monsters, earlier) before Background Acolyte.
            mockMonstersState.data = [{ index: 'acolyte', name: 'Acolyte' }];
            mockBackgroundsState.data = [{ index: 'acolyte', name: 'Acolyte' }];

            const { result } = renderHook(() => useSearchIndex('acolyte'));

            expect(result.current.results.map((e) => e.type)).toEqual(['Monster', 'Background']);
        });

        it('the rules-lane exact match still outranks a filter-lane substring match', () => {
            // Tier logic is dataset-agnostic: an exact Background match ranks
            // above a substring-tier monster match regardless of data order.
            mockMonstersState.data = [{ index: 'priest-acolyte', name: 'Priest Acolyte' }];
            mockBackgroundsState.data = [{ index: 'acolyte', name: 'Acolyte' }];

            const { result } = renderHook(() => useSearchIndex('acolyte'));

            expect(result.current.results.map((e) => e.type)).toEqual(['Background', 'Monster']);
        });
    });

    describe('empty and missing data', () => {
        it('returns an empty result set when all datasets are null', () => {
            // data:null + loading:false is ALSO the settled-ERROR shape (the
            // useDataCache catch path clears loading) — isLoading must be
            // false there too, so a failed dataset never pins the loading state.
            mockSpellsState.data = null;
            mockFeatsState.data = null;
            mockRacesState.data = null;
            mockClassesState.data = null;
            mockMonstersState.data = null;
            mockMagicItemsState.data = null;
            mockEquipmentState.data = null;
            mockBackgroundsState.data = null;
            mockWeaponMasteryState.data = null;
            mockManeuversState.data = null;
            mockConditionsState.data = null;
            mockFightingStylesState.data = null;

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current).toEqual({ results: [], totalMatches: 0, isLoading: false, hasError: false });
        });

        it('returns an empty result set when all datasets are empty', () => {
            const { result } = renderHook(() => useSearchIndex());

            expect(result.current).toEqual({ results: [], totalMatches: 0, isLoading: false, hasError: false });
        });
    });

    describe('query filtering and result truncation', () => {
        const makeSpells = (count, prefix) =>
            Array.from({ length: count }, (_, i) => ({
                index: `${prefix.toLowerCase()}-${i}`,
                name: `${prefix} ${i}`,
            }));

        it('returns the whole index with totalMatches when the query is empty', () => {
            mockSpellsState.data = makeSpells(3, 'Fire');

            const { result } = renderHook(() => useSearchIndex(''));

            expect(result.current.totalMatches).toBe(3);
            expect(result.current.results).toHaveLength(3);
        });

        it('returns the true total match count alongside the capped slice', () => {
            mockSpellsState.data = [...makeSpells(55, 'Dragon'), ...makeSpells(5, 'Fire')];

            const { result } = renderHook(() => useSearchIndex('dragon'));

            expect(result.current.totalMatches).toBe(55);
            expect(result.current.results).toHaveLength(50);
        });

        it('does not truncate when matches fit within the cap', () => {
            mockSpellsState.data = makeSpells(10, 'Dragon');

            const { result } = renderHook(() => useSearchIndex('dragon'));

            expect(result.current.totalMatches).toBe(10);
            expect(result.current.results).toHaveLength(10);
        });

        it('matches case-insensitively on the name substring', () => {
            mockSpellsState.data = [
                { index: 'fire-ball', name: 'Fire Ball' },
                { index: 'shield', name: 'Shield' },
            ];

            const { result } = renderHook(() => useSearchIndex('FIRE'));

            expect(result.current.totalMatches).toBe(1);
            expect(result.current.results[0].name).toBe('Fire Ball');
        });

        it('treats a whitespace-only query as empty (no filtering)', () => {
            mockSpellsState.data = makeSpells(2, 'Fire');

            const { result } = renderHook(() => useSearchIndex('   '));

            expect(result.current.totalMatches).toBe(2);
            expect(result.current.results).toHaveLength(2);
        });

        it('honours a custom maxResults cap while still reporting the true total', () => {
            mockSpellsState.data = makeSpells(10, 'Fire');

            const { result } = renderHook(() => useSearchIndex('', 3));

            expect(result.current.results).toHaveLength(3);
            expect(result.current.totalMatches).toBe(10);
        });
    });

    describe('rankMatches (pure relevance ranking)', () => {
        const entry = (name, type = 'Spell') => ({
            type,
            name,
            path: `/spells?index=${name.toLowerCase().replace(/\s+/g, '-')}`,
        });

        it('puts an exact name match ahead of substring matches', () => {
            const entries = [
                entry('Delayed Blast Fireball'),
                entry('Fireball'),
                entry('Necklace of Fireballs', 'Magic item'),
            ];

            const ranked = rankMatches(entries, 'fireball');

            expect(ranked.map((e) => e.name)).toEqual([
                'Fireball',
                'Delayed Blast Fireball',
                'Necklace of Fireballs',
            ]);
        });

        it('ranks case-insensitively', () => {
            const entries = [entry('Delayed Blast Fireball'), entry('Fireball')];

            const ranked = rankMatches(entries, 'FIREBALL');

            expect(ranked[0].name).toBe('Fireball');
        });

        it('trims the query before matching and ranking', () => {
            const entries = [entry('Delayed Blast Fireball'), entry('Fireball')];

            const ranked = rankMatches(entries, '  fireball  ');

            expect(ranked[0].name).toBe('Fireball');
        });

        it('tiers exact > prefix > substring regardless of data order', () => {
            const entries = [
                entry('Delayed Blast Fireball'),
                entry('Fire Bolt'),
                entry('Fireball'),
                entry('Fire'),
                entry('Necklace of Fireballs', 'Magic item'),
            ];

            const ranked = rankMatches(entries, 'fire');

            expect(ranked.map((e) => e.name)).toEqual([
                'Fire',
                'Fire Bolt',
                'Fireball',
                'Delayed Blast Fireball',
                'Necklace of Fireballs',
            ]);
        });

        it('preserves data order within a tier (reverse-alphabetical input stays put)', () => {
            const entries = [
                entry('Wand of Fireballs', 'Magic item'),
                entry('Delayed Blast Fireball'),
                entry('Necklace of Fireballs', 'Magic item'),
            ];

            const ranked = rankMatches(entries, 'fireball');

            expect(ranked.map((e) => e.name)).toEqual([
                'Wand of Fireballs',
                'Delayed Blast Fireball',
                'Necklace of Fireballs',
            ]);
        });

        it('keeps equal-tier exact duplicates in data order', () => {
            const entries = [
                entry('Fireball', 'Spell'),
                entry('Fireball', 'Monster'),
            ];

            const ranked = rankMatches(entries, 'fireball');

            expect(ranked.map((e) => e.type)).toEqual(['Spell', 'Monster']);
        });

        it('returns the entries unchanged for an empty query', () => {
            const entries = [entry('Fireball'), entry('Shield')];

            expect(rankMatches(entries, '')).toEqual(entries);
        });

        it('returns the entries unchanged for a whitespace-only query', () => {
            const entries = [entry('Fireball'), entry('Shield')];

            expect(rankMatches(entries, '   ')).toEqual(entries);
        });
    });

    describe('hyphen/space normalization', () => {
        const entry = (name, type = 'Spell') => ({
            type,
            name,
            path: `/spells?index=${name.toLowerCase().replace(/\s+/g, '-')}`,
        });

        it('matches a hyphenated query against a spaced display name', () => {
            // The URL-index form ("arcane-hand") must resolve the display
            // name ("Arcane Hand") — the deep-link/URL vocabulary users learn.
            const entries = [entry('Arcane Hand'), entry('Shield')];

            expect(rankMatches(entries, 'arcane-hand').map((e) => e.name)).toEqual(['Arcane Hand']);
        });

        it('matches a spaced query against a hyphenated name (same equivalence, other direction)', () => {
            // Real data: monsters.json carries "Kuo-Toa" — the spaced form
            // must resolve it exactly like the hyphenated one.
            const entries = [entry('Kuo-Toa', 'Monster'), entry('Fireball')];

            expect(rankMatches(entries, 'kuo toa').map((e) => e.name)).toEqual(['Kuo-Toa']);
            expect(rankMatches(entries, 'kuo-toa').map((e) => e.name)).toEqual(['Kuo-Toa']);
        });

        it('collapses repeated whitespace in the query', () => {
            const entries = [entry('Arcane Hand')];

            expect(rankMatches(entries, 'arcane  hand').map((e) => e.name)).toEqual(['Arcane Hand']);
            expect(rankMatches(entries, 'arcane -  hand').map((e) => e.name)).toEqual(['Arcane Hand']);
        });

        it('preserves tier semantics under normalization (exact > prefix > substring)', () => {
            // The substring match is FIRST in data order — only the tier
            // comparison can lift the normalized-exact match above it.
            const entries = [
                entry('Greater Arcane Hand'),
                entry('Arcane Hand of the Void'),
                entry('Arcane Hand'),
            ];

            expect(rankMatches(entries, 'arcane-hand').map((e) => e.name)).toEqual([
                'Arcane Hand',
                'Arcane Hand of the Void',
                'Greater Arcane Hand',
            ]);
        });

        it('treats a hyphen-only query as empty (hyphens normalize to spaces)', () => {
            const entries = [entry('Fireball'), entry('Shield')];

            expect(rankMatches(entries, ' - ')).toEqual(entries);
        });

        it('hook resolves the display-name entity from its hyphenated URL-index form', () => {
            mockSpellsState.data = [
                { index: 'arcane-hand', name: 'Arcane Hand' },
                { index: 'fire-ball', name: 'Fire Ball' },
            ];

            const { result } = renderHook(() => useSearchIndex('arcane-hand'));

            expect(result.current.results).toEqual([
                { type: 'Spell', name: 'Arcane Hand', path: '/spells?index=arcane-hand' },
            ]);
        });

        it('hook resolves a version-scoped feat from its hyphenated form under 2024', () => {
            mockRuleVersionState.ruleVersion = '2024';
            mockFeatsState.data = [{ index: 'boon-of-fate', name: 'Boon Of Fate' }];

            const { result } = renderHook(() => useSearchIndex('boon-of-fate'));

            expect(result.current.results).toEqual([
                { type: 'Feat', name: 'Boon Of Fate', path: '/rules/feats?index=boon-of-fate' },
            ]);
        });
    });

    describe('relevance-ranked hook results', () => {
        it('ranks the exact match first across datasets for "fireball"', () => {
            mockSpellsState.data = [
                { index: 'delayed-blast-fireball', name: 'Delayed Blast Fireball' },
                { index: 'fireball', name: 'Fireball' },
            ];
            mockMagicItemsState.data = [{ index: 'necklace_of_fireballs', name: 'Necklace of Fireballs' }];

            const { result } = renderHook(() => useSearchIndex('fireball'));

            expect(result.current.results.map((e) => e.name)).toEqual([
                'Fireball',
                'Delayed Blast Fireball',
                'Necklace of Fireballs',
            ]);
            expect(result.current.totalMatches).toBe(3);
            expect(result.current.results[0]).toEqual({
                type: 'Spell',
                name: 'Fireball',
                path: '/spells?index=fireball',
            });
        });

        it('applies the cap AFTER ranking so the exact match survives truncation', () => {
            // 51 substring-tier matches ("Old Dragon N") then the exact match
            // LAST in data order — pre-ranking code would drop it from the slice.
            const filler = Array.from({ length: 51 }, (_, i) => ({
                index: `old-dragon-${i}`,
                name: `Old Dragon ${i}`,
            }));
            mockSpellsState.data = [...filler, { index: 'dragon', name: 'Dragon' }];

            const { result } = renderHook(() => useSearchIndex('dragon'));

            expect(result.current.totalMatches).toBe(52);
            expect(result.current.results).toHaveLength(50);
            expect(result.current.results[0].name).toBe('Dragon');
        });
    });

    describe('isLoading', () => {
        // The loading flags ride the SAME mutable fixtures the data fields use
        // (the real hooks return them side by side); reset them here so every
        // test starts from the fully-resolved state.
        const loadingFixtures = [
            mockSpellsState, mockFeatsState, mockRacesState, mockClassesState,
            mockMonstersState, mockMagicItemsState, mockEquipmentState,
            mockBackgroundsState, mockWeaponMasteryState, mockManeuversState,
            mockConditionsState, mockFightingStylesState,
        ];

        beforeEach(() => {
            loadingFixtures.forEach((state) => { state.loading = false; });
        });

        it('is false when every dataset has resolved', () => {
            mockSpellsState.data = [{ index: 'fireball', name: 'Fireball' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.isLoading).toBe(false);
        });

        it('is true while a VERSIONED dataset is still loading', () => {
            mockSpellsState.loading = true;

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.isLoading).toBe(true);
        });

        it('is true while a NON-VERSIONED dataset is still loading', () => {
            mockConditionsState.loading = true;

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.isLoading).toBe(true);
        });

        it('settles false once the last loading dataset resolves (warm reopen)', () => {
            mockMonstersState.loading = true;
            const { result, rerender } = renderHook(() => useSearchIndex());
            expect(result.current.isLoading).toBe(true);

            mockMonstersState.loading = false;
            rerender();

            expect(result.current.isLoading).toBe(false);
        });
    });

    describe('hasError', () => {
        // The error flags ride the SAME mutable fixtures the data/loading
        // fields use (the real hooks return them side by side); reset them
        // here so every test starts from the fully-resolved, no-error state.
        const errorFixtures = [
            mockSpellsState, mockFeatsState, mockRacesState, mockClassesState,
            mockMonstersState, mockMagicItemsState, mockEquipmentState,
            mockBackgroundsState, mockWeaponMasteryState, mockManeuversState,
            mockConditionsState, mockFightingStylesState,
        ];

        beforeEach(() => {
            errorFixtures.forEach((state) => { state.error = null; });
        });

        it('is false when every dataset has resolved without error', () => {
            mockSpellsState.data = [{ index: 'fireball', name: 'Fireball' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.hasError).toBe(false);
        });

        it('is true when a NON-VERSIONED dataset fetch failed', () => {
            // The run-38 scenario: monsters.json aborts — its 636 entries drop
            // out of the index and the flag tells the consumer the shortened
            // result set is a failure, not absent data.
            mockMonstersState.error = new Error('fetch failed');

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.hasError).toBe(true);
        });

        it('is true when a VERSIONED dataset fetch failed', () => {
            mockSpellsState.error = new Error('fetch failed');

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.hasError).toBe(true);
        });

        it('never pins isLoading — the failed dataset settles loading (0965e22 contract)', () => {
            // data:null + loading:false + error set IS the settled-ERROR shape
            // (useDataCache's catch path clears loading alongside setting
            // error) — the palette must render it as final, not as loading.
            mockMonstersState.data = null;
            mockMonstersState.loading = false;
            mockMonstersState.error = new Error('fetch failed');

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.isLoading).toBe(false);
            expect(result.current.hasError).toBe(true);
        });

        it('clears when the error clears (recovery refetch)', () => {
            // fetchAndCache never caches a rejection — a palette reopen
            // refetches and the hook's error returns to null on success; the
            // fixture flip mirrors that recovery.
            mockMonstersState.error = new Error('fetch failed');
            const { result, rerender } = renderHook(() => useSearchIndex());
            expect(result.current.hasError).toBe(true);

            mockMonstersState.error = null;
            rerender();

            expect(result.current.hasError).toBe(false);
        });
    });
});