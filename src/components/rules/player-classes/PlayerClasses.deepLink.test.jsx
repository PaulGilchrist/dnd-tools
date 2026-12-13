// @maintained-by-ai 2026-12-13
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

  it('requests no scroll without ?index=, and only the card scroll on click-to-expand', async () => {
    useVersionedDataState.data = [cleric];

    render(classesElement('/rules/classes'));

    // No param: nothing expands on the untouched mount.
    expect(document.querySelector('.card.active')).toBeNull();

    fireEvent.click(screen.getByText('Cleric'));

    expect(document.querySelector('.card.active')?.id).toBe('cleric');
    // The regression lock: the child level-row scroll must NOT be requested (click flow too).
    expect(scrollIntoView).not.toHaveBeenCalledWith('level-1');

    // The deep-link scroll targets the CARD once the lane's rAF-wrapped request flushes.
    await waitFor(() => expect(scrollIntoView).toHaveBeenLastCalledWith('cleric'));
    // ...and NO empty-target request was ever made: a broken `if (shownCard)` guard on the
    // untouched mount would queue scrollIntoView(''), which (rAF queue order) fires BEFORE
    // the click's card scroll — so this stays deterministic after the waitFor above.
    expect(scrollIntoView).not.toHaveBeenCalledWith('');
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
// resolved any case. The lane now shares normaliseIndexParam (= slugify, Races.jsx pattern).
// These tests lock an UPPERCASE param resolving under BOTH rule versions (the 2024 roster
// renders through the SAME container) to the same expansion + card scroll. The lowercase 5e
// form is already locked by the cold deep-link test above.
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

  it.each([
    { label: 'under 5e', version: '5e' },
    { label: 'under 2024 (shared container)', version: '2024' },
  ])('resolves an UPPERCASE ?index= param $label to the card expansion + scroll', async ({ version }) => {
    useRuleVersionState.ruleVersion = version;

    render(classesElement('/rules/classes?index=BARBARIAN'));

    expect(document.querySelector('.card.active')?.id).toBe('barbarian');
    // The card scroll stays the last request under either roster (5e card / PlayerClass2024Header).
    await waitFor(() => expect(scrollIntoView).toHaveBeenLastCalledWith('barbarian'));
  });

  it('keeps a garbage ?index= a silent no-op — no card expands', () => {
    render(classesElement('/rules/classes?index=zzqx'));

    // The visible contract: nothing expands, nothing crashes (the scroll util silently
    // ignores unknown ids — a getElementById guard in data/utils.js, out of scope here
    // since scrollIntoView is mocked).
    expect(document.querySelector('.card.active')).toBeNull();
  });
});