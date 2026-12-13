// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { versionSwitchFilterDrop } from './filterFreshStartHint';
import { DEFAULT_SPELL_FILTER } from '../../utils/spellFilterDefaults';

// Gating decision for the version-switch fresh-filter hint (2026-12-13 QA
// backlog). The REAL utils/localStorage module works under jsdom
// (RuleVersionContext.test.jsx precedent) — asserting against real storage
// keeps the versioned key strings honest. The lane wiring (decision made at
// mount, hint rendered near the form) is locked in Spells.test.jsx.

const setStoredFilter = (key, filter) => localStorage.setItem(key, JSON.stringify(filter));
const filterWithName = (name) => ({ ...DEFAULT_SPELL_FILTER, name });
// A bare visit (no URL filter params) mounts the DEFAULTS — the shape the
// lane's loadSpellFilter produces when neither the URL nor storage carries a
// filter (the qualifying first flip's mount filter).
const defaultMount = () => ({ ...DEFAULT_SPELL_FILTER });

describe('versionSwitchFilterDrop', () => {
  beforeEach(() => {
    localStorage.removeItem('spellFilter');
    localStorage.removeItem('spellFilter2024');
  });

  it('returns the outgoing version on the qualifying first flip: incoming key missing + non-default outgoing', () => {
    setStoredFilter('spellFilter', filterWithName('fire'));

    expect(versionSwitchFilterDrop({ from: '5e', to: '2024' }, '2024', defaultMount())).toBe('5e');
  });

  it('mirrors the direction: flipping to 5e with a keyless 5e key and a non-default 2024 key', () => {
    setStoredFilter('spellFilter2024', filterWithName('fire'));

    expect(versionSwitchFilterDrop({ from: '2024', to: '5e' }, '5e', defaultMount())).toBe('2024');
  });

  it('returns null when the incoming version already has a saved filter (criterion 2 — nothing lost)', () => {
    setStoredFilter('spellFilter', filterWithName('fire'));
    setStoredFilter('spellFilter2024', filterWithName('shield'));

    expect(versionSwitchFilterDrop({ from: '5e', to: '2024' }, '2024', filterWithName('shield'))).toBeNull();
  });

  // Regression: bug-filter-fresh-start-hint-false-with-url-params — the lane
  // mounted from a share-link URL (?name=gale): the incoming key is absent
  // and the outgoing filter is non-default (criteria 2+4 hold), but the URL
  // branch of loadSpellFilter CARRIED the filter across — the mount did NOT
  // start fresh, so the hint's claim would be false.
  it('returns null when the mounted filter is NON-DEFAULT — a URL filter param carried the filter across (criterion 3)', () => {
    setStoredFilter('spellFilter', filterWithName('fire'));

    expect(versionSwitchFilterDrop({ from: '5e', to: '2024' }, '2024', filterWithName('gale'))).toBeNull();
  });

  it('returns null when the outgoing filter is default (criterion 4 — defaults-to-defaults loses nothing)', () => {
    setStoredFilter('spellFilter', { ...DEFAULT_SPELL_FILTER });

    expect(versionSwitchFilterDrop({ from: '5e', to: '2024' }, '2024', defaultMount())).toBeNull();
  });

  it('returns null when the outgoing key is absent too (nothing ever typed there)', () => {
    expect(versionSwitchFilterDrop({ from: '5e', to: '2024' }, '2024', defaultMount())).toBeNull();
  });

  it('returns null on a plain cold load — no switch signal (the triage note\'s negative)', () => {
    // Stale non-default 5e key + keyless 2024, but no toggle happened:
    // nothing vanished mid-session.
    setStoredFilter('spellFilter', filterWithName('fire'));

    expect(versionSwitchFilterDrop(null, '2024', defaultMount())).toBeNull();
  });

  it('returns null for a stale signal (to !== active version) or a same-version signal', () => {
    setStoredFilter('spellFilter', filterWithName('fire'));

    expect(versionSwitchFilterDrop({ from: '5e', to: '2024' }, '5e', defaultMount())).toBeNull();
    expect(versionSwitchFilterDrop({ from: '5e', to: '5e' }, '5e', defaultMount())).toBeNull();
  });

  it('is read-only — the decision writes NO localStorage keys', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    setStoredFilter('spellFilter', filterWithName('fire'));
    spy.mockClear(); // drop the fixture's own seed write

    versionSwitchFilterDrop({ from: '5e', to: '2024' }, '2024', defaultMount());

    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  // Cross-tab storage-event ADOPTION (run-66 backlog — the race-dependent
  // hint): the toggling tab's save effect seeds the incoming version's key
  // (often with DEFAULTS) BEFORE this tab's remount initializer reads it —
  // a race the harness cannot order — so key PRESENCE cannot mean "nothing
  // lost" for an adoption. The via:'storage' signal skips the key-presence
  // leg and decides by the pre-vs-post filter instead (race-independent);
  // the 'nav' re-fire gate stays for same-tab switches.
  describe('cross-tab adoption (via: "storage")', () => {
    const adopted = { from: '5e', to: '2024', via: 'storage' };

    it('incoming key ABSENT + non-default outgoing + defaults mount → hint owed', () => {
      setStoredFilter('spellFilter', filterWithName('fire'));

      expect(versionSwitchFilterDrop(adopted, '2024', defaultMount())).toBe('5e');
    });

    // The fixed case: the adverse-race state where the seed WON — the
    // pre-fix key-presence gate read the seeded key as "nothing lost" and
    // silenced the hint while the adopting tab's displayed filter was gone.
    it('incoming key PRESENT holding DEFAULTS (the adverse-race seed) + non-default outgoing + defaults mount → hint owed', () => {
      setStoredFilter('spellFilter', filterWithName('fire'));
      setStoredFilter('spellFilter2024', { ...DEFAULT_SPELL_FILTER });

      expect(versionSwitchFilterDrop(adopted, '2024', defaultMount())).toBe('5e');
    });

    it('incoming key holding a NON-DEFAULT filter that loads at mount → NO hint (nothing lost, not fresh)', () => {
      setStoredFilter('spellFilter', filterWithName('fire'));
      setStoredFilter('spellFilter2024', filterWithName('shield'));

      expect(versionSwitchFilterDrop(adopted, '2024', filterWithName('shield'))).toBeNull();
    });

    // The discrimination lock: the SAME storage state as the adverse-race
    // case above decides differently by initiation path — a 'nav' switch
    // keeps the re-fire gate (incoming key present → silent).
    it('the same state as the seeded case decides NULL for a nav switch — the re-fire gate is preserved', () => {
      setStoredFilter('spellFilter', filterWithName('fire'));
      setStoredFilter('spellFilter2024', { ...DEFAULT_SPELL_FILTER });

      expect(versionSwitchFilterDrop({ from: '5e', to: '2024', via: 'nav' }, '2024', defaultMount())).toBeNull();
    });
  });
});