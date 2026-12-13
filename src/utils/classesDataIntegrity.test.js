// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// src/utils/ → repo root
const DATA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'data');

const readData = (file) => JSON.parse(readFileSync(resolve(DATA_ROOT, file), 'utf8'));

const classEntries = (data) => (Array.isArray(data) ? data : Object.values(data));

// TOP-LEVEL class_levels only — subclass/major progressions (e.g. 5e Paladin
// Oath of the Ancients/Vengeance `3,3,7,15,18`) are deliberately out of scope:
// they legitimately repeat levels, and scripts/check-data-quality.mjs's
// duplicate-level rule tracks them separately.
const topLevelLevels = (entry) =>
    (entry.class_levels || [])
        .map((level) => level && level.level)
        .filter((level) => typeof level === 'number');

describe('classes data integrity (top-level class_levels)', () => {
    it.each([
        ['5e', 'classes.json'],
        ['2024', '2024/classes.json'],
    ])('%s classes cover every level 1-20 exactly once', (_label, file) => {
        const expected = Array.from({ length: 20 }, (_, i) => i + 1);
        const problems = [];
        classEntries(readData(file)).forEach((entry) => {
            const actual = [...topLevelLevels(entry)].sort((a, b) => a - b);
            if (actual.join(',') !== expected.join(',')) {
                problems.push(`${entry.name}: expected 1..20 once each, got ${actual.join(',')}`);
            }
        });
        expect(problems).toEqual([]);
    });

    it('2024 barbarian level-2 row carries the level-2 features (regression: mislabeled level 3)', () => {
        // Regression lock for bug-upstream-2024-barbarian-duplicate-level3:
        // barbarian class_levels[1] shipped `"level": 3` while its features
        // carried `feature.level: 2` (Danger Sense, Reckless Attack) and
        // `rages: 2` — the mislabeled row made level 2 unreachable and
        // duplicated level 3. The level-2 entry must own those features.
        // Class-specific regression guard. (The generic "feature.level ===
        // row.level" whole-file invariant below now holds on current 2024
        // data — the queued monk/fighter mislabels were fixed on 2026-12-13.)
        const barbarian = classEntries(readData('2024/classes.json'))
            .find((entry) => entry.name === 'Barbarian');
        const level2 = (barbarian.class_levels || []).find((entry) => entry.level === 2);
        expect(level2, 'barbarian has no level-2 entry').toBeDefined();
        const featureNames = (level2.features || []).map((feature) => feature.name);
        expect(featureNames).toContain('Danger Sense');
        expect(featureNames).toContain('Reckless Attack');
        (level2.features || []).forEach((feature) => {
            expect(feature.level, `${feature.name} should carry level 2`).toBe(2);
        });
        const level3 = (barbarian.class_levels || []).find((entry) => entry.level === 3);
        expect(level3.rages).toBe(3);
    });

    it('2024 fighter level-4 row carries Ability Score Improvement at level 4 (regression: mislabeled level 5)', () => {
        // Regression lock for the 2024 fighter ASI mislabel: class_levels[3]
        // (level 4) owned a sole feature "Ability Score Improvement" that
        // shipped `"level": 5`, mislabeling the 2024 Fighter's first ASI onto
        // the level-5 row. Fixed to 4 on 2026-12-13 (5e data never carried
        // this defect).
        const fighter = classEntries(readData('2024/classes.json'))
            .find((entry) => entry.name === 'Fighter');
        const level4 = (fighter.class_levels || []).find((entry) => entry.level === 4);
        expect(level4, 'fighter has no level-4 entry').toBeDefined();
        expect((level4.features || []).map((feature) => feature.name))
            .toEqual(['Ability Score Improvement']);
        (level4.features || []).forEach((feature) => {
            expect(feature.level, `${feature.name} should carry level 4`).toBe(4);
        });
    });

    it('2024 monk level-10 row carries the Heightened trio at level 10 (regression: mislabeled level 2)', () => {
        // Regression lock for the 2024 monk Heightened trio mislabel: the
        // level-10 row's Heightened Flurry of Blows / Heightened Patient
        // Defense / Heightened Step of the Wind each shipped `"level": 2`,
        // mislabeling the trio onto the level-2 row while sitting on the
        // level-10 row. Fixed to 10 on 2026-12-13 (5e data never carried this
        // defect). Exact pin: the row owns exactly these three Heightened
        // features, each carrying level 10.
        const monk = classEntries(readData('2024/classes.json'))
            .find((entry) => entry.name === 'Monk');
        const level10 = (monk.class_levels || []).find((entry) => entry.level === 10);
        expect(level10, 'monk has no level-10 entry').toBeDefined();
        const heightened = [
            'Heightened Flurry of Blows',
            'Heightened Patient Defense',
            'Heightened Step of the Wind',
        ];
        const trio = (level10.features || []).filter((feature) => heightened.includes(feature.name));
        expect(trio.map((feature) => feature.name).sort()).toEqual([...heightened].sort());
        trio.forEach((feature) => {
            expect(feature.level, `${feature.name} should carry level 10`).toBe(10);
        });
    });

    // Whole-file invariant for 2024 class rows: every feature must carry the
    // level of its owning class_levels row. The queued monk trio defect
    // (bug-list #12) was fixed on 2026-12-13, so this check now runs with
    // zero exceptions.
    it('2024 class rows: every feature carries its owning row level', () => {
        const problems = [];
        classEntries(readData('2024/classes.json')).forEach((entry) => {
            (entry.class_levels || []).forEach((row) => {
                (row.features || []).forEach((feature) => {
                    if (typeof feature.level !== 'number' || feature.level === row.level) {
                        return;
                    }
                    const key = `${entry.name}|${row.level}|${feature.name}`;
                    problems.push(`${key} — feature carries level ${feature.level}`);
                });
            });
        });
        expect(problems).toEqual([]);
    });
});
