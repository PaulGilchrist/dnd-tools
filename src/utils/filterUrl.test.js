import { describe, it, expect, vi } from 'vitest';
import { filterToParams, paramsToFilter } from './filterUrl';

// Mirrors DEFAULT_SPELL_FILTER (src/components/spells/Spells.jsx) — the only
// caller of paramsToFilter today.
const DEFAULTS = { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: '', status: 'All' };

const search = (qs) => new URLSearchParams(qs);

describe('paramsToFilter', () => {
  it('returns null when no filter params are present', () => {
    expect(paramsToFilter(search(''), DEFAULTS)).toBeNull();
    expect(paramsToFilter(search('index=fire-bolt'), DEFAULTS)).toBeNull();
  });

  it('passes well-ranged level params through untouched (no over-clamping)', () => {
    const filter = paramsToFilter(search('levelMin=1&levelMax=5'), DEFAULTS);
    expect(filter).toEqual({ ...DEFAULTS, levelMin: 1, levelMax: 5 });
  });

  // The UI-clamp contract: SpellFilter's levelMax handler is
  // `parseInt(v) || 9`, so typing 0 into levelMax with levelMin=9 yields 9
  // (the field default) — levelMin is never touched and the result is never
  // an inverted range. The URL path must produce EXACTLY that filter state.
  it('clamps ?levelMin=9&levelMax=0 to 9/9 exactly as the UI handler does', () => {
    const filter = paramsToFilter(search('levelMin=9&levelMax=0'), DEFAULTS);
    expect(filter.levelMin).toBe(9);
    expect(filter.levelMax).toBe(9);
  });

  it('clamps a lone levelMax=0 and the empty-string param to the default', () => {
    expect(paramsToFilter(search('levelMax=0'), DEFAULTS).levelMax).toBe(9);
    // Number('') === 0 — an empty param hits the same clamp, mirroring the
    // handler's NaN || 9 fallback for a cleared input.
    expect(paramsToFilter(search('levelMax='), DEFAULTS).levelMax).toBe(9);
  });

  it('clamps levelMin=0&levelMax=0 to the full default range', () => {
    const filter = paramsToFilter(search('levelMin=0&levelMax=0'), DEFAULTS);
    expect(filter.levelMin).toBe(0);
    expect(filter.levelMax).toBe(9);
  });

  it('leaves levelMin untouched — the UI types values the URL must mirror', () => {
    expect(paramsToFilter(search('levelMin=9'), DEFAULTS).levelMin).toBe(9);
    // The min="9" attribute does not prevent typing 99 in the UI
    // (parseInt('99') || 0 = 99), so the URL must not clamp it either.
    expect(paramsToFilter(search('levelMin=99'), DEFAULTS).levelMin).toBe(99);
  });

  it('passes inverted NON-zero ranges through — the UI allows them (no general clamp)', () => {
    // Verified live: levelMin=9 + typing 5 into levelMax persists 9/5 (empty
    // result). A general min>max clamp here would DIVERGE from the UI.
    const filter = paramsToFilter(search('levelMin=9&levelMax=5'), DEFAULTS);
    expect(filter.levelMin).toBe(9);
    expect(filter.levelMax).toBe(5);
  });

  it('still repairs garbage level values to the defaults via sanitizeFilter', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const filter = paramsToFilter(search('levelMin=abc&levelMax=xyz'), DEFAULTS);
    expect(filter.levelMin).toBe(0);
    expect(filter.levelMax).toBe(9);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('levelMin'));
    warn.mockRestore();
  });

  it('carries non-level params through and fills the rest from defaults', () => {
    const filter = paramsToFilter(search('name=fire&class=Wizard'), DEFAULTS);
    expect(filter).toEqual({ ...DEFAULTS, name: 'fire', class: 'Wizard' });
  });

  // URL-vs-UI name-length parity (2026-12-10 QA): ?name= bypassed the
  // input's maxLength, rendered the "Name should be less than 50
  // characters" alert, AND persisted the over-length value — the next bare
  // visit re-showed the alert. The URL path now clamps to MAX_NAME_LENGTH,
  // exactly what typing into the maxLength-bound input can produce.
  it('clamps an over-length ?name= param to MAX_NAME_LENGTH', () => {
    const long = 'x'.repeat(60);
    const filter = paramsToFilter(search(`name=${long}`), DEFAULTS);
    expect(filter.name).toHaveLength(49);
    expect(filter.name).toBe(long.slice(0, 49));
  });

  it('passes a name exactly at MAX_NAME_LENGTH through untouched', () => {
    const atBound = 'y'.repeat(49);
    expect(paramsToFilter(search(`name=${atBound}`), DEFAULTS).name).toBe(atBound);
  });
});

describe('filterToParams', () => {
  it('serializes the round-trip filter keys', () => {
    const params = filterToParams({ ...DEFAULTS, name: 'fire' });
    const parsed = new URLSearchParams(params);
    expect(parsed.get('name')).toBe('fire');
    expect(parsed.get('levelMin')).toBe('0');
    expect(parsed.get('levelMax')).toBe('9');
  });

  it('round-trips a clamped filter identically', () => {
    const clamped = paramsToFilter(search('levelMin=9&levelMax=0'), DEFAULTS);
    const reparsed = paramsToFilter(search(filterToParams(clamped)), DEFAULTS);
    expect(reparsed).toEqual(clamped);
  });

  it('round-trips a clamped over-length name identically', () => {
    const clamped = paramsToFilter(search(`name=${'z'.repeat(60)}`), DEFAULTS);
    const reparsed = paramsToFilter(search(filterToParams(clamped)), DEFAULTS);
    expect(reparsed).toEqual(clamped);
    expect(reparsed.name).toHaveLength(49);
  });
});