import { describe, it, expect, vi, beforeEach } from 'vitest';
import { StrictMode } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PlayerClasses from './PlayerClasses';
import { scrollIntoView } from '../../../data/utils';

// Regression: bug-classes-deeplink-scroll-override — on a cold ?index= deep link the card
// mounted already expanded at the default level 1, and PlayerClassLevels' mount-time
// scrollIntoView('level-1') raced the lane's deep-link scroll (PlayerClasses.jsx): as the last
// smooth scrollTo to run it won, landing the page mid-card (rect.top ≈ -275) instead of the
// app-wide 61px navbar offset. The child effect is now gated to user-initiated level changes.
// This locks the lane-level contract with the REAL child tree (mocked scrollIntoView only):
// the card expands and the level-row scroll is never requested. Mirrors Races.deepLink.test.jsx.

const useVersionedDataState = { data: [], loading: false };
const useRuleVersionState = { ruleVersion: '5e' };

vi.mock('../../../hooks/useVersionedData', () => ({
  useVersionedData: vi.fn(() => useVersionedDataState),
}));

vi.mock('../../../context/RuleVersionContext', () => ({
  useRuleVersion: vi.fn(() => useRuleVersionState),
}));

vi.mock('../../../data/utils', () => ({
  scrollIntoView: vi.fn(),
}));

// Minimal renderable 5e class shape — every expanded-card child guards its optional fields.
const cleric = {
  index: 'cleric',
  name: 'Cleric',
  hit_die: 8,
  class_levels: [
    { level: 1, features: [] },
    { level: 2, features: [] },
  ],
};

// Second class for the id-uniqueness lock — same minimal shape.
const barbarian = {
  index: 'barbarian',
  name: 'Barbarian',
  hit_die: 12,
  class_levels: [
    { level: 1, features: [] },
  ],
};

describe('PlayerClasses — deep-link scroll landing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useRuleVersionState.ruleVersion = '5e';
    useVersionedDataState.data = [];
    useVersionedDataState.loading = false;
  });

  // StrictMode mirrors the app (main.jsx) — its double-mount is what interleaved the
  // competing scrolls in the filed bug.
  const classesElement = (path) => (
    <StrictMode>
      <MemoryRouter initialEntries={[path]}>
        <PlayerClasses />
      </MemoryRouter>
    </StrictMode>
  );

  it('expands the target card on a cold deep link without requesting the competing level-1 scroll', async () => {
    useVersionedDataState.data = [cleric];

    render(classesElement('/rules/classes?index=cleric'));

    // Expansion (playbook pattern: query .card.active, read the id off it).
    expect(document.querySelector('.card.active')?.id).toBe('cleric');

    // The regression lock: the child level-row scroll must NOT be requested for the
    // deep-link mount — pre-fix this failed with scrollIntoView('level-1').
    expect(scrollIntoView).not.toHaveBeenCalledWith('level-1');

    // The deep-link scroll targets the CARD and stays the last request once the lane's
    // requestAnimationFrame-wrapped scroll has flushed (header/level effects run before it).
    await waitFor(() => expect(scrollIntoView).toHaveBeenLastCalledWith('cleric'));
  });

  it('still scrolls to the card on click-to-expand (the unaffected flow stays unaffected)', async () => {
    useVersionedDataState.data = [cleric];

    render(classesElement('/rules/classes'));

    fireEvent.click(screen.getByText('Cleric'));

    expect(document.querySelector('.card.active')?.id).toBe('cleric');
    expect(scrollIntoView).not.toHaveBeenCalledWith('level-1');
    await waitFor(() => expect(scrollIntoView).toHaveBeenLastCalledWith('cleric'));
  });

  it('does not scroll at all without an ?index= param', () => {
    useVersionedDataState.data = [cleric];

    render(classesElement('/rules/classes'));

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('renders each class index exactly once as a DOM id (card carries it; wrapper must not duplicate)', () => {
    useVersionedDataState.data = [cleric, barbarian];

    render(classesElement('/rules/classes'));

    // Regression lock (docs/test-setup-playbook.md): the list wrapper and the
    // inner PlayerClass/PlayerClass2024 card used to share id=<index>
    // (duplicate nested DOM ids — invalid HTML; the same class d83b305
    // cleaned in spells/monsters/equipment). Only the card carries the id
    // now — asserted here against the REAL child tree — so each index must
    // appear exactly once; re-adding a wrapper id flips the count to 2 and
    // fails. Collapsed cards render no other ids (the header carries none).
    expect(document.querySelectorAll('#cleric')).toHaveLength(1);
    expect(document.querySelectorAll('#barbarian')).toHaveLength(1);
  });
});

// 2026-12-11 run-28 backlog: the lane normalized ?index= with a local .replace(/[\s+]/g,'-')
// only, so an uppercase param was a silent no-op while the races/maneuvers/backgrounds lanes
// resolved any case. The lane now shares normaliseIndexParam (= slugify, Races.jsx pattern) —
// these tests lock BOTH case forms resolving to the same expansion under BOTH rule versions
// (the 2024 roster renders through the SAME container), plus the garbage-index no-op.
describe('PlayerClasses — deep-link ?index= case tolerance', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useRuleVersionState.ruleVersion = '5e';
    useVersionedDataState.data = [barbarian];
    useVersionedDataState.loading = false;
  });

  const classesElement = (path) => (
    <MemoryRouter initialEntries={[path]}>
      <PlayerClasses />
    </MemoryRouter>
  );

  it('resolves an UPPERCASE ?index= param under 5e (silent no-op pre-fix)', async () => {
    render(classesElement('/rules/classes?index=BARBARIAN'));

    expect(document.querySelector('.card.active')?.id).toBe('barbarian');
    await waitFor(() => expect(scrollIntoView).toHaveBeenLastCalledWith('barbarian'));
  });

  it('resolves a lowercase ?index= param under 5e to the same expansion', async () => {
    render(classesElement('/rules/classes?index=barbarian'));

    expect(document.querySelector('.card.active')?.id).toBe('barbarian');
    await waitFor(() => expect(scrollIntoView).toHaveBeenLastCalledWith('barbarian'));
  });

  it('resolves an UPPERCASE ?index= param under 2024 to the same expansion (shared container)', async () => {
    useRuleVersionState.ruleVersion = '2024';

    render(classesElement('/rules/classes?index=BARBARIAN'));

    expect(document.querySelector('.card.active')?.id).toBe('barbarian');
    // PlayerClass2024Header scrolls to the card id when expanded — same target either way.
    await waitFor(() => expect(scrollIntoView).toHaveBeenLastCalledWith('barbarian'));
  });

  it('keeps a garbage ?index= a silent no-op — no card expands', async () => {
    render(classesElement('/rules/classes?index=zzqx'));

    // The lane still requests the scroll for any non-empty param (pre-existing behavior),
    // but the scroll util silently ignores unknown ids (getElementById guard in
    // data/utils.js) — the visible contract is: nothing expands, nothing errors.
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith('zzqx'));
    expect(document.querySelector('.card.active')).toBeNull();
  });
});