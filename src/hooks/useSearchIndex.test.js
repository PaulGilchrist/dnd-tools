// @maintained-by-ai 2026-12-13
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

const allDataStates = [
    mockSpellsState, mockFeatsState, mockRacesState, mockClassesState,
    mockMonstersState, mockMagicItemsState, mockEquipmentState,
    mockBackgroundsState, mockWeaponMasteryState, mockManeuversState,
    mockConditionsState, mockFightingStylesState,
];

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
        // Reset data AND the loading/error flags that ride the same fixtures
        // (the real hooks return them side by side) so every test starts from
        // the fully-resolved, no-error state.
        allDataStates.forEach((state) => {
            state.data = [];
            state.loading = false;
            state.error = null;
        });
    });

    describe('deep-link paths', () => {
        // One entry per source record, each carrying the EXACT path its lane
        // consumes for ?index=. The fixtures are slug-stable under BOTH rule
        // versions (5e keys feats/races on slugify(index), 2024 on
        // slugify(name) — see the slug-derived tests for the discriminating
        // branches), so the whole index shape can be locked under either
        // version. Maneuvers/weapon masteries/fighting styles carry
        // slugify(name) because those lanes render cards on the slugified
        // name (their DOM ids); the 2024-only lanes (backgrounds/maneuvers/
        // weapon mastery) are indexed under BOTH versions — their routes
        // render under either rule version with the Only2024ContentNotice
        // banner — and conditions/fighting styles are shared.
        it.each(['5e', '2024'])('indexes all twelve datasets with deep-link paths under %s', (version) => {
            mockRuleVersionState.ruleVersion = version;
            mockSpellsState.data = [{ index: 'fireball', name: 'Fireball' }];
            mockMonstersState.data = [{ index: 'adult-black-dragon', name: 'Adult Black Dragon' }];
            mockMagicItemsState.data = [{ index: 'rope_of_climbing', name: 'Rope of Climbing' }];
            mockEquipmentState.data = [{ index: 'longsword', name: 'Longsword' }];
            mockFeatsState.data = [{ index: 'actor', name: 'Actor' }];
            mockRacesState.data = [{ index: 'half-elf', name: 'Half-Elf' }];
            mockClassesState.data = [{ index: 'cleric', name: 'Cleric' }];
            mockBackgroundsState.data = [{ index: 'acolyte', name: 'Acolyte' }];
            mockManeuversState.data = [{ name: 'Disarming Attack' }];
            mockWeaponMasteryState.data = [{ name: 'Cleave' }, { name: 'Great Cleave' }];
            mockConditionsState.data = [{ index: 'blinded', name: 'Blinded' }];
            mockFightingStylesState.data = [{ name: 'Archery' }, { name: 'Blind Fighting' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toHaveLength(14);
            [
                { type: 'Spell', name: 'Fireball', path: '/spells?index=fireball' },
                { type: 'Monster', name: 'Adult Black Dragon', path: '/monsters/search?index=adult-black-dragon' },
                { type: 'Magic item', name: 'Rope of Climbing', path: '/magic-items?index=rope_of_climbing' },
                { type: 'Equipment', name: 'Longsword', path: '/equipment-items?index=longsword' },
                { type: 'Feat', name: 'Actor', path: '/rules/feats?index=actor' },
                { type: 'Race', name: 'Half-Elf', path: '/rules/races?index=half-elf' },
                { type: 'Class', name: 'Cleric', path: '/rules/classes?index=cleric' },
                { type: 'Background', name: 'Acolyte', path: '/2024/rules/backgrounds?index=acolyte' },
                { type: 'Maneuver', name: 'Disarming Attack', path: '/2024/rules/maneuvers?index=disarming-attack' },
                { type: 'Weapon mastery', name: 'Cleave', path: '/2024/rules/weapon-mastery?index=cleave' },
                { type: 'Weapon mastery', name: 'Great Cleave', path: '/2024/rules/weapon-mastery?index=great-cleave' },
                { type: 'Condition', name: 'Blinded', path: '/rules/conditions?index=blinded' },
                { type: 'Fighting style', name: 'Archery', path: '/rules/fighting-styles?index=archery' },
                { type: 'Fighting style', name: 'Blind Fighting', path: '/rules/fighting-styles?index=blind-fighting' },
            ].forEach((expected) => {
                expect(result.current.results).toContainEqual(expected);
            });
        });
    });

    describe('slug-derived ids mirror the lane keying', () => {
        // The version-dependent branches: slug-stable fixtures above cannot
        // discriminate them, so these use data shapes that only the correct
        // branch resolves.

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

        it('keys 5e races/feats on slugify(index), not the raw index', () => {
            mockRuleVersionState.ruleVersion = '5e';
            // Non-slug-stable indexes prove the hook slugifies: the raw
            // values ('Half-Orc', 'Actor') would NOT deep-link-match the
            // lanes' slugified keys.
            mockRacesState.data = [{ index: 'Half-Orc', name: 'Half-Orc' }];
            mockFeatsState.data = [{ index: 'Actor', name: 'Actor' }];

            const { result } = renderHook(() => useSearchIndex());

            expect(result.current.results).toContainEqual({
                type: 'Race',
                name: 'Half-Orc',
                path: '/rules/races?index=half-orc',
            });
            expect(result.current.results).toContainEqual({
                type: 'Feat',
                name: 'Actor',
                path: '/rules/feats?index=actor',
            });
        });
    });

    describe('version scoping', () => {
        // spells/feats/races/classes come from useVersionedData, which feeds
        // ONLY the ACTIVE version's roster — the hook contributes that data
        // as-is. The fixture flip below mirrors the versioned hook's own
        // scoping (equipment is scoped by the hook itself — next describe).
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

        it.each([
            ['5e', 'potion-of-healing-5e'],
            ['2024', 'potion-of-healing-2024'],
        ])('indexes exactly ONE "Potion of healing" under %s — the %s variant', (version, potionIndex) => {
            mockRuleVersionState.ruleVersion = version;
            mockEquipmentState.data = [...potionPair, { index: 'longsword', name: 'Longsword' }];

            const { result } = renderHook(() => useSearchIndex('potion of healing'));

            expect(result.current.results).toEqual([
                { type: 'Equipment', name: 'Potion of healing', path: `/equipment-items?index=${potionIndex}` },
            ]);
            expect(result.current.totalMatches).toBe(1);
        });

        it('indexes 2024-tagged Tools and untagged equipment under BOTH versions', () => {
            // Real-data shape: 33 of the 34 "2024"-tagged equipment entries
            // are Tools and must stay indexed under either rule version (the
            // predicate's carve-out); untagged items are always indexed.
            const thievesTools = { index: 'thieves-tools', name: "Thieves' Tools", equipment_category: 'Tools', rules: '2024' };

            mockEquipmentState.data = [thievesTools, { index: 'longsword', name: 'Longsword' }];
            const expected = [
                { type: 'Equipment', name: "Thieves' Tools", path: '/equipment-items?index=thieves-tools' },
                { type: 'Equipment', name: 'Longsword', path: '/equipment-items?index=longsword' },
            ];

            mockRuleVersionState.ruleVersion = '5e';
            const under5e = renderHook(() => useSearchIndex(''));
            expect(under5e.result.current.results).toEqual(expected);

            mockRuleVersionState.ruleVersion = '2024';
            const under2024 = renderHook(() => useSearchIndex(''));
            expect(under2024.result.current.results).toEqual(expected);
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
            // above a substring-tier monster match regardless of data order —
            // rules datasets rank IN the shared list, not appended per lane.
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
            allDataStates.forEach((state) => { state.data = null; });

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

        it.each(['', '   '])('returns the whole index with totalMatches for a %j query (empty or whitespace-only)', (query) => {
            mockSpellsState.data = makeSpells(3, 'Fire');

            const { result } = renderHook(() => useSearchIndex(query));

            expect(result.current.totalMatches).toBe(3);
            expect(result.current.results).toHaveLength(3);
        });

        it('returns the true total match count alongside the capped slice', () => {
            mockSpellsState.data = [...makeSpells(55, 'Dragon'), ...makeSpells(5, 'Fire')];

            const { result } = renderHook(() => useSearchIndex('dragon'));

            expect(result.current.totalMatches).toBe(55);
            expect(result.current.results).toHaveLength(50);
        });

        it('honours a custom maxResults cap while still reporting the true total', () => {
            mockSpellsState.data = makeSpells(10, 'Fire');

            const { result } = renderHook(() => useSearchIndex('', 3));

            expect(result.current.results).toHaveLength(3);
            expect(result.current.totalMatches).toBe(10);
        });

        it('matches case-insensitively on the name substring, trimming surrounding whitespace', () => {
            mockSpellsState.data = [
                { index: 'fire-ball', name: 'Fire Ball' },
                { index: 'shield', name: 'Shield' },
            ];

            const { result } = renderHook(() => useSearchIndex('  FIRE '));

            expect(result.current.totalMatches).toBe(1);
            expect(result.current.results[0].name).toBe('Fire Ball');
        });
    });

    describe('rankMatches (pure relevance ranking)', () => {
        const entry = (name, type = 'Spell') => ({
            type,
            name,
            path: `/spells?index=${name.toLowerCase().replace(/\s+/g, '-')}`,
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

        it.each(['', '   ', ' - '])('returns the entries unchanged for a %j query (empty after normalization)', (query) => {
            const entries = [entry('Fireball'), entry('Shield')];

            expect(rankMatches(entries, query)).toEqual(entries);
        });

        it('treats hyphens and spaces as equivalent on both sides, collapsing repeated whitespace', () => {
            // The URL-index form ("arcane-hand") must resolve the display name
            // ("Arcane Hand") — the deep-link/URL vocabulary users learn. Real
            // data: monsters.json carries "Kuo-Toa", so the spaced query form
            // must resolve it exactly like the hyphenated one.
            const entries = [entry('Arcane Hand'), entry('Kuo-Toa', 'Monster'), entry('Shield')];

            expect(rankMatches(entries, 'arcane-hand').map((e) => e.name)).toEqual(['Arcane Hand']);
            expect(rankMatches(entries, 'kuo toa').map((e) => e.name)).toEqual(['Kuo-Toa']);
            expect(rankMatches(entries, 'kuo-toa').map((e) => e.name)).toEqual(['Kuo-Toa']);
            expect(rankMatches(entries, 'arcane  hand').map((e) => e.name)).toEqual(['Arcane Hand']);
            expect(rankMatches(entries, 'arcane -  hand').map((e) => e.name)).toEqual(['Arcane Hand']);
        });

        it('folds smart (curly) apostrophes so a U+2019 query resolves the straight-apostrophe data name', () => {
            // Smart punctuation on macOS/iOS types U+2019 where a typist means
            // the straight apostrophe. Real data: spells.json carries
            // "Arcanist's Magic Aura" (0x27) — the curly form of the query
            // must resolve the SAME single exact match as the straight form,
            // never a zero-result false negative.
            const entries = [entry("Arcanist's Magic Aura"), entry('Shield')];
            const straight = rankMatches(entries, "Arcanist's Magic Aura");
            const curly = rankMatches(entries, 'Arcanist\u2019s Magic Aura');

            expect(curly).toEqual(straight);
            expect(curly).toEqual([entry("Arcanist's Magic Aura")]);
            // Partial curly query and the left-single-quote variant fold too.
            expect(rankMatches(entries, 'Arcanist\u2019s').map((e) => e.name)).toEqual(["Arcanist's Magic Aura"]);
            expect(rankMatches(entries, 'Arcanist\u2018s Magic Aura').map((e) => e.name)).toEqual(["Arcanist's Magic Aura"]);
            // Straight-form regression: unchanged behavior.
            expect(straight.map((e) => e.name)).toEqual(["Arcanist's Magic Aura"]);
        });

        it('folds BOTH sides — a curly-apostrophe data name matches a straight query (symmetry)', () => {
            // The data census is straight-only today, but the fold must not
            // assume it: a curly name resolves the straight query form too,
            // so neither side can produce the false negative alone.
            const entries = [entry('Arcanist\u2019s Magic Aura'), entry('Shield')];

            expect(rankMatches(entries, "Arcanist's Magic Aura").map((e) => e.name))
                .toEqual(['Arcanist\u2019s Magic Aura']);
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

        it('a smart-punctuation (U+2019) query resolves the straight-apostrophe spell exactly like the straight form', () => {
            // Real data: spells.json carries "Arcanist's Magic Aura"
            // (index "arcanists-magic-aura", 0x27). A macOS/iOS smart-
            // punctuation query must reach the SAME single exact match —
            // pre-fix it false-negatived to "No matches".
            mockSpellsState.data = [{ index: 'arcanists-magic-aura', name: "Arcanist's Magic Aura" }];

            const straight = renderHook(() => useSearchIndex("Arcanist's Magic Aura"));
            const curly = renderHook(() => useSearchIndex('Arcanist\u2019s Magic Aura'));

            expect(curly.result.current).toEqual(straight.result.current);
            expect(curly.result.current.totalMatches).toBe(1);
            expect(curly.result.current.results).toEqual([
                { type: 'Spell', name: "Arcanist's Magic Aura", path: '/spells?index=arcanists-magic-aura' },
            ]);
        });
    });

    describe('isLoading', () => {
        it.each([
            ['a VERSIONED dataset (spells)', mockSpellsState],
            ['a NON-VERSIONED dataset (conditions)', mockConditionsState],
        ])('is true while %s is still loading', (label, fixture) => {
            fixture.loading = true;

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
        it.each([
            ['a VERSIONED dataset (spells)', mockSpellsState],
            ['a NON-VERSIONED dataset (monsters)', mockMonstersState],
        ])('is true when %s fetch failed', (label, fixture) => {
            // The run-38 scenario: a failed dataset's entries drop out of the
            // index and the flag tells the consumer the shortened result set
            // is a failure, not absent data.
            fixture.error = new Error('fetch failed');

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