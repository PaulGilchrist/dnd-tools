import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import FilterControls from './Monster2024FilterControls';

const DATA_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'public', 'data');
const readMonsters = () => JSON.parse(readFileSync(resolve(DATA_ROOT, 'monsters.json'), 'utf8'));

// Regression for bug-monster-type-filter-vocabulary (2026-12-11): the Type
// dropdown's hardcoded vocabulary had drifted from monsters.json — 19 of 636
// monsters were unreachable through the Type axis (Swarm ×11 plus six
// "swarm of Tiny beasts" plus the parenthetical "humanoid (any race)" Bard and
// "humanoid (thri-kreen)" Thri-Kreen). The upstream data normalized the six
// "swarm of Tiny beasts" rows into "Swarm" and the two parenthetical rows into
// "Humanoid" (committed in dnd-campaign-suite, synced here), and the dropdown
// gained the Swarm option. The useMonsterFilter predicate is a case-INSENSITIVE
// exact match and the data legitimately carries lowercase/title-case pairs
// (humanoid/Humanoid), so the comparison is case-folded and TWO-WAY: every
// data type value matches ≥1 option, and every option matches ≥1 data value
// (no dead options). Same drift-lock pattern as the magic-items fix.
describe('Monster2024FilterControls — type vocabulary vs monsters.json', () => {
    const renderTypeSelect = () => {
        const { container } = render(<FilterControls filter={{ type: 'All' }} updateFilter={vi.fn()} />);
        return container.querySelector('select[name="type"]');
    };

    it('option values cover exactly the unique type values in monsters.json (case-folded, both directions)', () => {
        const typeSelect = renderTypeSelect();
        const optionValues = Array.from(typeSelect.options).map((o) => o.value);
        // First option is the "All" sentinel; the rest are exactly the data types
        expect(optionValues[0]).toBe('All');
        const dataTypes = [...new Set(readMonsters().map((m) => m.type.toLowerCase()))].sort();
        const options = optionValues.slice(1).map((v) => v.toLowerCase()).sort();
        expect(options).toEqual(dataTypes);
    });

    it('locks the 2026-12-11 normalization: Swarm reachable, stale variants gone from the data', () => {
        const optionValues = Array.from(renderTypeSelect().options).map((o) => o.value);
        expect(optionValues).toContain('Swarm');
        const types = readMonsters().map((m) => m.type);
        expect(types).not.toContain('swarm of Tiny beasts');
        expect(types).not.toContain('humanoid (any race)');
        expect(types).not.toContain('humanoid (thri-kreen)');
        // the merged swarm rows are reachable: every swarm-typed monster matches
        // the single Swarm option case-insensitively
        const swarmOptions = optionValues.filter((v) => v.toLowerCase() === 'swarm');
        expect(swarmOptions).toHaveLength(1);
        expect(types.filter((t) => t.toLowerCase() === 'swarm').length).toBeGreaterThan(0);
    });
});