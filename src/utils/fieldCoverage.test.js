// @maintained-by-ai 2026-12-13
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
    it('splits on dots, drops legacy [] markers and empty segments, keeps the any-depth marker', () => {
        expect(normalizePath('class_levels[].features[].name')).toEqual(['class_levels', 'features', 'name']);
        expect(normalizePath('a..b')).toEqual(['a', 'b']);
        expect(normalizePath('')).toEqual([]);
        expect(normalizePath('**.automation')).toEqual(['**', 'automation']);
    });
});

describe('collectDataPaths', () => {
    it('treats array indices as transparent and returns sorted, de-duplicated paths', () => {
        const paths = collectDataPaths([{ level: 1, features: [{ name: 'Rage' }] }, { level: 2 }]);
        expect(paths).toEqual(['features', 'features.name', 'level']);
    });

    it('keeps numeric-looking object keys verbatim and never descends into null or primitives', () => {
        const paths = collectDataPaths({
            upcast_at_slot_level: { 1: 'one target', 2: 'two targets' },
            a: null,
            b: 'text',
            c: 0,
            d: [1, 2],
        });
        expect(paths).toEqual(['a', 'b', 'c', 'd', 'upcast_at_slot_level', 'upcast_at_slot_level.1', 'upcast_at_slot_level.2']);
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

    it('reports uncovered paths as unaccounted and a declared path as covering its whole subtree', () => {
        const partial = checkCoverage(data, [{ path: 'name' }, { path: 'hit_die' }]);
        expect(partial.unaccounted).toContain('class_levels.level');
        expect(partial.unaccounted).toContain('secret_thing');
        expect(partial.unaccounted).not.toContain('name');
        expect(partial.dataPaths).toContain('secret_thing.nested.deep');

        const full = checkCoverage(data, coverEverything);
        expect(full.unaccounted).toEqual([]);
        expect(full.dataPaths).toContain('class_levels.features.name');
    });

    describe('exclusions', () => {
        // `b` alone would cover b.c.automation under plain prefix matching. The exclusion must
        // still win, otherwise `**.automation` could never exclude a nested block.
        it('wins over a broader renderer that also covers the path', () => {
            const result = checkCoverage({ b: { c: { automation: { x: 1 } } } }, [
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

        it('matches at any position, counts every excluded path, and leaves siblings accounted', () => {
            const anywhere = {
                a: { automation: { x: 1 } },
                b: { c: { automation: { y: 2 }, kept: 3 } },
            };
            const result = checkCoverage(anywhere, [
                { path: 'a' }, { path: 'b' },
                { path: '**.automation', exclude: 'machine-facing' },
            ]);
            expect(result.unaccounted).toEqual([]);
            // a.automation, a.automation.x, b.c.automation, b.c.automation.y — b.c.kept survives
            expect(result.excludedCount).toBe(4);
        });
    });

    it('ignores entries with no usable path, and reports entries that match no data as stale', () => {
        const result = checkCoverage(data, coverEverything.concat([{}, { path: '' }, null, { path: 'gone_away' }]));
        expect(result.stale).toEqual(['gone_away']);
        expect(result.unaccounted).toEqual([]);
    });
});

describe('formatCoverageReport', () => {
    it('lists unaccounted and stale paths, and omits the sections when the file is clean', () => {
        const report = formatCoverageReport('sample.json', checkCoverage({ a: 1, b: 2 }, [{ path: 'a' }, { path: 'zzz' }]));
        expect(report).toContain('sample.json');
        expect(report).toContain('UNACCOUNTED');
        expect(report).toContain('- b');
        expect(report).toContain('STALE');
        expect(report).toContain('- zzz');

        const clean = formatCoverageReport('clean.json', checkCoverage({ a: 1 }, [{ path: 'a' }]));
        expect(clean).not.toContain('UNACCOUNTED');
        expect(clean).not.toContain('STALE');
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

    it('getConfigsFor appends the global exclusions to the domain entries, and falls back for unregistered files', () => {
        const configs = getConfigsFor('classes.json');
        expect(configs[configs.length - 1]).toEqual(GLOBAL_EXCLUSIONS[0]);
        expect(configs.length).toBeGreaterThan(GLOBAL_EXCLUSIONS.length);
        expect(getConfigsFor('not-a-real-file.json')).toEqual(GLOBAL_EXCLUSIONS);
    });
});

// ─── Integration: the real data files ──────────────────────────────────────────────
// Every registered file must be fully accounted for: no unaccounted data paths and no stale
// registry entries. A new registry entry must therefore ship with its complete domain config —
// the coverage test never passes by omission.

describe('real data files', () => {
    DATA_FILE_REGISTRY.forEach((entry) => {
        it(`${entry.file} is fully accounted for`, () => {
            const result = checkCoverage(readData(entry.file), getConfigsFor(entry.file));
            expect(typeof result.excludedCount, entry.file).toBe('number');
            expect(result.dataPaths.length, entry.file).toBeGreaterThan(0);
            expect(result.unaccounted, entry.file).toEqual([]);
            expect(result.stale, entry.file).toEqual([]);
        });
    });
});