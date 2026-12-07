import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectDataPaths, checkCoverage, formatCoverageReport, normalizePath } from './fieldCoverage';
import { DATA_FILE_REGISTRY, getConfigsFor } from './field-configs/index';
import { GLOBAL_EXCLUSIONS } from './field-configs/_exclusions';

// src/utils/ → repo root
const DATA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'data');

const readData = (file) => JSON.parse(readFileSync(resolve(DATA_ROOT, file), 'utf8'));

describe('normalizePath', () => {
    it('splits on dots and drops the legacy [] marker', () => {
        expect(normalizePath('class_levels[].features[].name')).toEqual(['class_levels', 'features', 'name']);
    });

    it('drops empty segments', () => {
        expect(normalizePath('a..b')).toEqual(['a', 'b']);
        expect(normalizePath('')).toEqual([]);
    });

    it('preserves the any-depth marker', () => {
        expect(normalizePath('**.automation')).toEqual(['**', 'automation']);
    });
});

describe('collectDataPaths', () => {
    it('makes array indices transparent', () => {
        const paths = collectDataPaths([{ level: 1, features: [{ name: 'Rage' }] }]);
        expect(paths).toContain('level');
        expect(paths).toContain('features');
        expect(paths).toContain('features.name');
        expect(paths.some((p) => p.includes('0'))).toBe(false);
    });

    it('keeps numeric-looking object keys verbatim', () => {
        const paths = collectDataPaths({ upcast_at_slot_level: { 1: 'one target', 2: 'two targets' } });
        expect(paths).toContain('upcast_at_slot_level');
        expect(paths).toContain('upcast_at_slot_level.1');
        expect(paths).toContain('upcast_at_slot_level.2');
    });

    it('does not traverse into null or primitives', () => {
        const paths = collectDataPaths({ a: null, b: 'text', c: 0, d: [1, 2] });
        expect(paths.sort()).toEqual(['a', 'b', 'c', 'd']);
    });

    it('returns sorted, de-duplicated paths', () => {
        const paths = collectDataPaths([{ x: 1 }, { x: 2 }]);
        expect(paths).toEqual(['x']);
    });
});

describe('checkCoverage', () => {
    // A renderer declaration covers its whole subtree, so a test that wants a nested path left
    // "unaccounted" must not declare any of its ancestors.
    const data = {
        name: 'Barbarian',
        hit_die: 12,
        class_levels: [{ level: 1, features: [{ name: 'Rage' }] }],
        secret_thing: { nested: { deep: 1 } },
    };

    const coverEverything = [
        { path: 'name' },
        { path: 'hit_die' },
        { path: 'class_levels' },
        { path: 'secret_thing' },
    ];

    it('reports paths with no registry entry as unaccounted', () => {
        const result = checkCoverage(data, [{ path: 'name' }, { path: 'hit_die' }]);
        expect(result.unaccounted).toContain('class_levels.level');
        expect(result.unaccounted).toContain('secret_thing');
        expect(result.unaccounted).not.toContain('name');
    });

    it('treats a registry entry as covering everything nested beneath it', () => {
        const result = checkCoverage(data, coverEverything);
        expect(result.unaccounted).toEqual([]);
        expect(result.dataPaths).toContain('secret_thing.nested.deep');
        expect(result.dataPaths).toContain('class_levels.features.name');
    });

    it('prefers the most specific renderer for a path', () => {
        const result = checkCoverage({ a: { b: 1, c: 2 } }, [{ path: 'a' }, { path: 'a.b' }]);
        expect(result.unaccounted).toEqual([]);
        expect(result.stale).toEqual([]);
    });

    describe('exclusions', () => {
        // `b` alone would cover b.c.automation under plain prefix matching. The exclusion must
        // still win, otherwise `**.automation` could never exclude a nested block.
        const nestedAutomation = { b: { c: { automation: { x: 1 } } } };

        it('wins over a broader renderer that also covers the path', () => {
            const result = checkCoverage(nestedAutomation, [
                { path: 'b' },
                { path: '**.automation', exclude: 'machine-facing' },
            ]);
            expect(result.excludedCount).toBe(2);
            expect(result.unaccounted).toEqual([]);
        });

        it('is not reported as stale when the file has no such block', () => {
            const result = checkCoverage(data, coverEverything.concat([
                { path: '**.automation', exclude: 'machine-facing' },
            ]));
            expect(result.stale).toEqual([]);
            expect(result.unaccounted).toEqual([]);
        });

        it('matches at any position', () => {
            const anywhere = { a: { automation: { x: 1 } }, b: { c: { automation: { y: 2 } } } };
            const result = checkCoverage(anywhere, [
                { path: 'a' }, { path: 'b' },
                { path: '**.automation', exclude: 'machine-facing' },
            ]);
            expect(result.unaccounted).toEqual([]);
            // a.automation, a.automation.x, b.c.automation, b.c.automation.y
            expect(result.excludedCount).toBe(4);
        });

        it('leaves siblings of an excluded block accounted', () => {
            const result = checkCoverage(
                { b: { c: { automation: { x: 1 }, kept: 2 } } },
                [{ path: 'b' }, { path: '**.automation', exclude: 'machine-facing' }],
            );
            expect(result.excludedCount).toBe(2);
            expect(result.unaccounted).toEqual([]);
        });
    });

    it('reports registry entries that match no data as stale', () => {
        const result = checkCoverage(data, coverEverything.concat([{ path: 'gone_away' }]));
        expect(result.stale).toEqual(['gone_away']);
        expect(result.unaccounted).toEqual([]);
    });

    it('ignores entries with no usable path', () => {
        const result = checkCoverage(data, coverEverything.concat([{}, { path: '' }, null]));
        expect(result.stale).toEqual([]);
        expect(result.unaccounted).toEqual([]);
    });
});

describe('formatCoverageReport', () => {
    it('lists unaccounted and stale paths', () => {
        const result = checkCoverage({ a: 1, b: 2 }, [{ path: 'a' }, { path: 'zzz' }]);
        const report = formatCoverageReport('sample.json', result);
        expect(report).toContain('sample.json');
        expect(report).toContain('UNACCOUNTED');
        expect(report).toContain('- b');
        expect(report).toContain('STALE');
        expect(report).toContain('- zzz');
    });

    it('omits the problem sections when the file is clean', () => {
        const report = formatCoverageReport('sample.json', checkCoverage({ a: 1 }, [{ path: 'a' }]));
        expect(report).not.toContain('UNACCOUNTED');
        expect(report).not.toContain('STALE');
    });
});

describe('GLOBAL_EXCLUSIONS', () => {
    it('only excludes automation — everything else must be declared per domain', () => {
        expect(GLOBAL_EXCLUSIONS).toHaveLength(1);
        expect(GLOBAL_EXCLUSIONS[0].path).toBe('**.automation');
        expect(GLOBAL_EXCLUSIONS[0].exclude).toBeTruthy();
    });
});

describe('DATA_FILE_REGISTRY', () => {
    it('has no duplicate file entries', () => {
        const files = DATA_FILE_REGISTRY.map((entry) => entry.file);
        expect(new Set(files).size).toBe(files.length);
    });

    it('every registered file exists on disk and parses', () => {
        DATA_FILE_REGISTRY.forEach((entry) => {
            expect(() => readData(entry.file), `${entry.file} should be readable`).not.toThrow();
        });
    });

    it('getConfigsFor returns the global exclusions plus the domain entries', () => {
        const configs = getConfigsFor('classes.json');
        expect(configs[configs.length - 1].path).toBe('**.automation');
    });

    it('getConfigsFor falls back to exclusions only for an unregistered file', () => {
        expect(getConfigsFor('not-a-real-file.json')).toEqual(GLOBAL_EXCLUSIONS);
    });
});

// ─── Integration: the real data files ──────────────────────────────────────────────
// These are the baseline the coverage plans reduce to zero. While a domain plan is unimplemented
// the check reports unaccounted paths; once its registry is filled in the assertion tightens to
// "no unaccounted paths". Track the flip list in 00-foundation-data-coverage.md.

const PLANS_COMPLETED = new Set([
    'classes.json',
    '2024/classes.json',
    'monsters.json',
    'spells.json',
    '2024/spells.json',
    'feats.json',
    '2024/feats.json',
    'races.json',
    '2024/races.json',
    'magic-items.json',
    'equipment.json',
    '2024/maneuvers.json',
    '2024/backgrounds.json',
    'wild-magic-surge.json',
    'fighting-styles.json',
    'npc-names.json',
    'building-names.json',
    'conditions.json',
    'ability-scores.json',
    'monster-types.json',
    'monster-subtypes.json',
    'locations.json',
    'rules.json',
    'weapon-properties.json',
    '2024/weapon-mastery.json',
]);

describe('real data files', () => {
    it('produces a well-formed result for every registered file', () => {
        DATA_FILE_REGISTRY.forEach((entry) => {
            const result = checkCoverage(readData(entry.file), getConfigsFor(entry.file));
            expect(Array.isArray(result.dataPaths), entry.file).toBe(true);
            expect(Array.isArray(result.unaccounted), entry.file).toBe(true);
            expect(Array.isArray(result.stale), entry.file).toBe(true);
            expect(typeof result.excludedCount, entry.file).toBe('number');
            expect(result.dataPaths.length, entry.file).toBeGreaterThan(0);
        });
    });

    DATA_FILE_REGISTRY.forEach((entry) => {
        const done = PLANS_COMPLETED.has(entry.file);
        it.skipIf(!done)(`${entry.file} has no unaccounted paths`, () => {
            const result = checkCoverage(readData(entry.file), getConfigsFor(entry.file));
            expect(result.unaccounted).toEqual([]);
        });

        it(`${entry.file} has no stale registry entries`, () => {
            const result = checkCoverage(readData(entry.file), getConfigsFor(entry.file));
            expect(result.stale).toEqual([]);
        });
    });
});
