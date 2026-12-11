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
    ])('%s classes have no duplicate level values', (_label, file) => {
        const offenders = [];
        classEntries(readData(file)).forEach((entry) => {
            const levels = topLevelLevels(entry);
            const seen = new Set();
            levels.forEach((level) => {
                if (seen.has(level)) offenders.push(`${entry.name}: level ${level} duplicated`);
                seen.add(level);
            });
        });
        expect(offenders).toEqual([]);
    });

    it.each([
        ['5e', 'classes.json'],
        ['2024', '2024/classes.json'],
    ])('%s classes cover every level 1-20 exactly once', (_label, file) => {
        const problems = [];
        classEntries(readData(file)).forEach((entry) => {
            const expected = Array.from({ length: 20 }, (_, i) => i + 1);
            const actual = [...topLevelLevels(entry)].sort((a, b) => a - b);
            if (actual.join(',') !== expected.join(',')) {
                problems.push(
                    `${entry.name}: expected 1..20 once each, got ${actual.join(',')}`,
                );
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
        const barbarian = classEntries(readData('2024/classes.json'))
            .find((entry) => entry.name === 'Barbarian');
        const level2 = (barbarian.class_levels || []).find((entry) => entry.level === 2);
        expect(level2, 'barbarian has no level-2 entry').toBeDefined();
        const featureNames = (level2.features || []).map((feature) => feature.name);
        expect(featureNames).toContain('Danger Sense');
        expect(featureNames).toContain('Reckless Attack');
        expect(featureNames.every((name) => name)).toBe(true);
        (level2.features || []).forEach((feature) => {
            expect(feature.level, `${feature.name} should carry level 2`).toBe(2);
        });
        const level3 = (barbarian.class_levels || []).find((entry) => entry.level === 3);
        expect(level3.rages).toBe(3);
    });
});