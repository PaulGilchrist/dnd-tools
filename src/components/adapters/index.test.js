// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import * as adapters from './index';
import { normalizeMonster2024 } from './monsterAdapters';
import { normalizeSpell5e, normalizeSpell2024 } from './spellAdapters';
import { normalizeMagicItem } from './magicItemAdapters';

describe('adapters/index barrel', () => {
    it('re-exports exactly the four adapters, wired to their source modules', () => {
        expect(Object.keys(adapters).sort()).toEqual([
            'normalizeMagicItem',
            'normalizeMonster2024',
            'normalizeSpell2024',
            'normalizeSpell5e'
        ]);
        expect(adapters.normalizeMonster2024).toBe(normalizeMonster2024);
        expect(adapters.normalizeSpell5e).toBe(normalizeSpell5e);
        expect(adapters.normalizeSpell2024).toBe(normalizeSpell2024);
        expect(adapters.normalizeMagicItem).toBe(normalizeMagicItem);
    });
});