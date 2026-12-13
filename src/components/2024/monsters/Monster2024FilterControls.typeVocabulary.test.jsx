// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import FilterControls from './Monster2024FilterControls';

const DATA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'public', 'data');
const readMonsters = () => JSON.parse(readFileSync(resolve(DATA_ROOT, 'monsters.json'), 'utf8'));

// Drift lock for the Type dropdown vocabulary (regression
// bug-monster-type-filter-vocabulary, 2026-12-11: 19 of 636 monsters became
// unreachable when the hardcoded options drifted from monsters.json). The
// useMonsterFilter predicate is a case-INSENSITIVE exact match and the data
// legitimately carries lowercase/title-case pairs, so the lock is a
// case-folded, TWO-WAY set equality on what the user can actually pick:
// every data type matches ≥1 option and every option matches ≥1 data type
// (no dead options). This one assertion subsumes the per-variant pins of the
// original regression (stale "swarm of Tiny beasts" / parenthetical rows
// re-appearing in data, Swarm missing or duplicated in options) — any such
// drift breaks set equality here. Sibling coverage: the form-wiring checks
// live in Monster2024FilterControls.test.jsx and the URL-boundary clamps
// against the shared vocabulary in utils/monsterFilterUrl.test.js.
describe('Monster2024FilterControls — type vocabulary vs monsters.json', () => {
    it('dropdown type options equal the unique type values in monsters.json (case-folded, both directions)', () => {
        const { container } = render(<FilterControls filter={{ type: 'All' }} updateFilter={vi.fn()} />);
        const typeSelect = container.querySelector('select[name="type"]');
        expect(typeSelect).not.toBeNull();

        const optionValues = Array.from(typeSelect.options).map((o) => o.value);
        // First option is the "All" sentinel; the rest are exactly the data types
        expect(optionValues[0]).toBe('All');
        const dataTypes = [...new Set(readMonsters().map((m) => m.type.toLowerCase()))].sort();
        const options = optionValues.slice(1).map((v) => v.toLowerCase()).sort();
        expect(options).toEqual(dataTypes);
    });
});