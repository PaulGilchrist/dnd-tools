// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RuleVersionProvider } from '../../context/RuleVersionContext';

// No-flash contract for the 2026-12-10 (run 11) QA backlog item: MonsterLore
// used to copy hook data into `monsters`/`monsterSubtypes` state inside an
// effect, so the FIRST render after data loads derived typeGroups from the
// EMPTY state copies — a transient 13-group census before the subtype-derived
// Ooze group appeared one tick later. The state copies are gone; groups now
// derive from hook data in render. The call-count + exact-args assertions are
// the regression detectors: a re-introduced state copy would add a second,
// empty-data derivation call even though the post-act DOM eventually
// converges (effects flush inside rerender's act, so the census alone would
// not catch it). Accordion exclusivity and loading-state coverage live in
// MonsterLore.urlSync.test.jsx and MonsterLore.test.jsx.

// Mutable state for mocking hooks (same pattern as MonsterLore.test.jsx)
const useMonstersState = { data: [], loading: false };
const useMonsterTypesState = { data: [], loading: false };
const useMonsterSubtypesState = { data: [], loading: false };

vi.mock('../../data/dataService', () => ({
  getBaseUrl: vi.fn(() => ''),
  useDataCache: vi.fn((key) => {
    if (key === 'monsters') return useMonstersState;
    if (key === 'monsterTypes') return useMonsterTypesState;
    return { data: [], loading: false };
  }),
  useMonsters: vi.fn(() => useMonstersState),
  useMonsterTypes: vi.fn(() => useMonsterTypesState),
  useMonsterSubtypes: vi.fn(() => useMonsterSubtypesState),
}));

vi.mock('../../data/utils', () => ({
  scrollIntoView: vi.fn(),
}));

vi.mock('../../utils/htmlUtils', () => ({
  renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

// Spy on the REAL derivation (importOriginal + selective override — the
// playbook pattern) so tests can assert what the render path fed it.
vi.mock('../../utils/monsterGrouping', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    groupSubtypesByType: vi.fn(actual.groupSubtypesByType),
  };
});

vi.mock('../2024/monsters/Monster2024', () => ({
  default: vi.fn(({ monster }) => (
          <div data-testid={`monster2024-${monster?.index}`}>{monster?.name}</div>
      )),
}));

vi.mock('../2024/monsters/SubtypeCard', () => ({
  default: vi.fn(() => (
          <div data-testid="subtype-card">Subtype</div>
      )),
}));

import MonsterLore from './MonsterLore';
import { groupSubtypesByType } from '../../utils/monsterGrouping';

describe('MonsterLore — no transient group flash', () => {
    // Mini dataset mirroring the real mechanism that produces the 14th group:
    // the 'gray-oozes' subtype's monsters carry type 'Ooze', and 'Ooze' is
    // ABSENT from monster-types.json — no type's monsters array matches the
    // subtype's indices, so groupSubtypesByType synthesizes the Ooze group via
    // resolveParentType's first-monster type fallback: the group's parent type
    // is taken from the first monster's own `type` field. (The fixture's
    // monsters carry capital 'Ooze' while the subtype carries lowercase
    // 'ooze' — the getElementById('Ooze') assertion below pins that
    // first-monster source.)
    const noFlashMonsters = [
        { index: 'gray-ooze', name: 'Gray Ooze', type: 'Ooze' },
        { index: 'psychic-gray-ooze', name: 'Psychic Gray Ooze', type: 'Ooze' },
    ];
    const noFlashTypes = [
        { index: 'beast', name: 'Beast', description: '<p>Beasts.</p>', monsters: [], book: 'MM', page: 1 },
        { index: 'dragon', name: 'Dragon', description: '<p>Dragons.</p>', monsters: [], book: 'MM', page: 2 },
    ];
    const noFlashSubtypes = [
        { index: 'gray-oozes', name: 'Gray Oozes', type: 'ooze', description: '<p>Slimes.</p>', monsters: ['gray-ooze', 'psychic-gray-ooze'] },
    ];

    const loreElement = () => (
        <RuleVersionProvider>
            <MemoryRouter>
                <MonsterLore />
            </MemoryRouter>
        </RuleVersionProvider>
    );

    beforeEach(() => {
        vi.clearAllMocks();
        // Start in the loading phase (data not yet resolved).
        useMonstersState.data = null;
        useMonstersState.loading = true;
        useMonsterTypesState.data = null;
        useMonsterTypesState.loading = true;
        useMonsterSubtypesState.data = null;
        useMonsterSubtypesState.loading = true;
    });

    it('the first post-load render already derives the subtype group — no state-copy intermediate', () => {
        const { rerender } = render(loreElement());
        expect(groupSubtypesByType).not.toHaveBeenCalled();

        // Data resolves. Fresh element — rerender with the identical element
        // reference is a silent no-op (React bails out), so build a new one.
        useMonstersState.loading = false;
        useMonstersState.data = noFlashMonsters;
        useMonsterTypesState.loading = false;
        useMonsterTypesState.data = noFlashTypes;
        useMonsterSubtypesState.loading = false;
        useMonsterSubtypesState.data = noFlashSubtypes;
        rerender(loreElement());

        // Census on the FIRST post-load render: every group, including the
        // subtype-derived Ooze group (id on the .outer.card).
        expect(document.querySelectorAll('.outer.card')).toHaveLength(3);
        expect(document.getElementById('Ooze')).toBeInTheDocument();

        // The derivation ran ONCE, fed the hook data directly — no render cycle
        // lost to the state copy. Pre-fix this was TWO calls: the first render
        // derived from the empty state copies ([], [], types) → 2 groups (no
        // Ooze), then the effect's setState re-rendered with the full data.
        expect(groupSubtypesByType).toHaveBeenCalledTimes(1);
        expect(groupSubtypesByType).toHaveBeenCalledWith(
            noFlashSubtypes, noFlashMonsters, noFlashTypes
        );
    });
});
