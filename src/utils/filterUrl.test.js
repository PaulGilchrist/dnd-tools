// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { filterToParams, paramsToFilter, hasFilterParams, stripFilterParams, normalizeNameParam } from './filterUrl';
import { CASTING_TIME_OPTIONS, CLASS_OPTIONS, STATUS_OPTIONS } from './spellFilterOptions';

// Mirrors DEFAULT_SPELL_FILTER (src/components/spells/Spells.jsx) — the only
// caller of paramsToFilter today.
const DEFAULTS = { castingTime: 'All', class: 'All', levelMin: 0, levelMax: 9, name: '', status: 'All', bookmarked: 'All' };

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
  // `parseInt(v) || 9`, so levelMax=0 is a state the UI can never produce —
  // levelMin is never touched and the result is never an inverted range.
  it('clamps levelMax=0 (lone, inverted, or empty-string) to the default 9', () => {
    const both = paramsToFilter(search('levelMin=9&levelMax=0'), DEFAULTS);
    expect(both.levelMin).toBe(9);
    expect(both.levelMax).toBe(9);
    expect(paramsToFilter(search('levelMax=0'), DEFAULTS).levelMax).toBe(9);
    // Number('') === 0 — an empty param hits the same clamp, mirroring the
    // handler's NaN || 9 fallback for a cleared input.
    expect(paramsToFilter(search('levelMax='), DEFAULTS).levelMax).toBe(9);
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

  it('repairs garbage level values to the defaults via sanitizeFilter', () => {
    // sanitizeFilter's repair+warn contract is locked in localStorage.test.js;
    // here the garbage Number() coercion (NaN) reaching that repair is the
    // behavior under test.
    const filter = paramsToFilter(search('levelMin=abc&levelMax=xyz'), DEFAULTS);
    expect(filter.levelMin).toBe(0);
    expect(filter.levelMax).toBe(9);
  });

  it('carries non-level params through and fills the rest from defaults', () => {
    const filter = paramsToFilter(search('name=fire&class=Wizard'), DEFAULTS);
    expect(filter).toEqual({ ...DEFAULTS, name: 'fire', class: 'Wizard' });
  });

  // A lone bookmarked param counts as a present filter (not null) — the share
  // row carries the same 3-option axis the sibling lanes expose. The legacy
  // 'Bookmarked' normalization to 'true' happens in the lane's load path
  // (loadSpellFilter), locked in Spells.test.jsx.
  it('carries a lone bookmarked param through and fills the rest from defaults', () => {
    const filter = paramsToFilter(search('bookmarked=false'), DEFAULTS);
    expect(filter).toEqual({ ...DEFAULTS, bookmarked: 'false' });
  });

  // URL-vs-UI name-length parity (2026-12-10 QA): the input's maxLength
  // (MAX_NAME_LENGTH) bounds what typing can produce, so ?name= must clamp to
  // exactly the same bound instead of rendering the over-length alert.
  it('clamps an over-length ?name= to MAX_NAME_LENGTH and passes the boundary through', () => {
    const long = 'x'.repeat(60);
    const clamped = paramsToFilter(search(`name=${long}`), DEFAULTS).name;
    expect(clamped).toHaveLength(49);
    expect(clamped).toBe(long.slice(0, 49));
    const atBound = 'y'.repeat(49);
    expect(paramsToFilter(search(`name=${atBound}`), DEFAULTS).name).toBe(atBound);
  });
});

// Regression (bug-spells-enum-filter-params-unvalidated): castingTime/class/
// status/bookmarked are select-backed axes with a fixed option vocabulary, but
// paramsToFilter passed them through untouched — a hand-built URL
// (?castingTime=Bogus) produced a filter state the controlled <select> cannot
// represent AND persisted the garbage. paramsToFilter now clamps each enum
// param to its shared vocabulary (spellFilterOptions.js — the same source
// SpellFilter.jsx renders from), falling back to the lane default.
describe('paramsToFilter — enum-vocabulary clamp', () => {
  // One consistent default filter from garbage on ALL axes: the four axes used
  // to disagree on the same input (castingTime/class excluded everything;
  // status silently no-op'd). Clamped, they all converge on the default.
  it('clamps ALL bogus enum axes together into one consistent default filter', () => {
    const filter = paramsToFilter(search('castingTime=Bogus&class=Bogus&status=Bogus&bookmarked=Bogus'), DEFAULTS);
    expect(filter).toEqual({ ...DEFAULTS });
  });

  // The boundary accepts EXACTLY the form's vocabulary: every option in the
  // shared arrays passes through unchanged. If the vocabulary grows but the
  // clamp does not accept a new option, this fails — the form and the URL
  // boundary cannot drift.
  it('passes every shared-vocabulary value through unchanged', () => {
    CASTING_TIME_OPTIONS.forEach((value) => {
      expect(paramsToFilter(search(`castingTime=${encodeURIComponent(value)}`), DEFAULTS).castingTime).toBe(value);
    });
    CLASS_OPTIONS.forEach((value) => {
      expect(paramsToFilter(search(`class=${encodeURIComponent(value)}`), DEFAULTS).class).toBe(value);
    });
    STATUS_OPTIONS.forEach((value) => {
      expect(paramsToFilter(search(`status=${encodeURIComponent(value)}`), DEFAULTS).status).toBe(value);
    });
  });

  // The legacy 'Bookmarked' literal passes through here — the lane's load path
  // (loadSpellFilter) owns normalizing it to 'true'. Locking it at the boundary
  // keeps that normalization reachable from a URL.
  it("passes the legacy 'Bookmarked' bookmarked value through (lane normalizes to 'true')", () => {
    expect(paramsToFilter(search('bookmarked=Bookmarked'), DEFAULTS).bookmarked).toBe('Bookmarked');
  });
});

describe('filterToParams', () => {
  it('serializes every filter key with its exact value', () => {
    const params = filterToParams({ ...DEFAULTS, name: 'fire', levelMin: 2, levelMax: 7, castingTime: '1 Action', bookmarked: 'true' });
    expect(Object.fromEntries(new URLSearchParams(params))).toEqual({
      name: 'fire',
      class: 'All',
      levelMin: '2',
      levelMax: '7',
      castingTime: '1 Action',
      status: 'All',
      bookmarked: 'true',
    });
  });

  // Garbage in, stable out: every clamp (levelMax=0, over-length name, bogus
  // enum) produces a filter that survives a serialize/reparse cycle unchanged.
  it('round-trips clamped filters identically (garbage never returns via the share row)', () => {
    const clamped = paramsToFilter(search(`levelMin=9&levelMax=0&name=${'z'.repeat(60)}&castingTime=Bogus`), DEFAULTS);
    const reparsed = paramsToFilter(search(filterToParams(clamped)), DEFAULTS);
    expect(reparsed).toEqual(clamped);
    expect(reparsed.levelMax).toBe(9);
    expect(reparsed.name).toHaveLength(49);
    expect(reparsed.castingTime).toBe('All');
  });
});

// Reset-path URL cleanup (2026-12-11 QA — a reload reverted a deep-link-loaded
// reset): Reset restored the filter state but left the query in the address
// bar, and the URL takes precedence over localStorage on load — the reload
// re-applied the old params and undid the reset. stripFilterParams removes
// EXACTLY the FILTER_PARAM_KEYS entries and preserves everything else
// (?index= is an expansion param, not a filter); hasFilterParams gates the
// lane's URL write so a typed-filter Reset never churns history.
describe('stripFilterParams', () => {
  const fullFilterQuery = 'name=zzqx&class=All&levelMin=0&levelMax=9&castingTime=All&status=All&bookmarked=true';

  it('removes every filter param — the empty result re-parses to no filter', () => {
    const stripped = stripFilterParams(search(fullFilterQuery));
    expect(stripped.toString()).toBe('');
    expect(paramsToFilter(stripped, DEFAULTS)).toBeNull();
    expect(hasFilterParams(stripped)).toBe(false);
  });

  it('preserves non-filter params (?index=) — selective removal, never a blanket clear', () => {
    const stripped = stripFilterParams(search(`${fullFilterQuery}&index=zzqx-nonexistent`));
    expect([...stripped.entries()]).toEqual([['index', 'zzqx-nonexistent']]);
  });

  it('does not mutate the input params', () => {
    const input = search(`${fullFilterQuery}&index=fire-bolt`);
    stripFilterParams(input);
    expect(input.get('name')).toBe('zzqx');
    expect(input.get('index')).toBe('fire-bolt');
  });
});

describe('hasFilterParams', () => {
  it('is true for any single filter key and false when none are present', () => {
    expect(hasFilterParams(search('name='))).toBe(true);
    expect(hasFilterParams(search('levelMax=0'))).toBe(true);
    expect(hasFilterParams(search('bookmarked=true'))).toBe(true);
    expect(hasFilterParams(search(''))).toBe(false);
    expect(hasFilterParams(search('index=fire-bolt'))).toBe(false);
  });
});

// Address-bar normalization (2026-12-10 QA backlog): an over-length ?name=
// clamps into the filter via paramsToFilter, but the raw param stayed in the
// address bar — the URL misrepresented the active filter. normalizeNameParam
// rewrites the param to its clamped value via history.replaceState, passing
// the EXISTING history.state through (React Router's usr/idx position entry
// lives there — nulling it breaks back/forward) and touching ONLY the name
// param. Pattern: ThemeContext's consumeThemeParam.
describe('normalizeNameParam', () => {
  const longName = 'x'.repeat(60);
  const clampedName = longName.slice(0, 49);

  // Point the jsdom URL at a path with the given search (e.g.
  // '?name=xxx'). jsdom's URL persists across tests in a file — reset to a
  // clean base in beforeEach (ThemeContext.test.jsx pattern).
  const setSearch = (search) => {
    window.history.replaceState(null, '', `/${search}`);
  };

  beforeEach(() => {
    setSearch('');
  });

  it('rewrites an over-length ?name= param to the clamped value — siblings and hash survive', () => {
    setSearch(`?name=${longName}&index=fire-bolt#section`);

    normalizeNameParam();

    expect(window.location.search).toBe(`?name=${clampedName}&index=fire-bolt`);
    expect(window.location.hash).toBe('#section');
  });

  it('preserves the existing history state through the rewrite (router usr/idx untouched)', () => {
    // React Router keeps its position entry in history.state; the rewrite
    // must pass it through or back/forward navigation breaks.
    const routerState = { usr: '/spells', idx: 3 };
    window.history.replaceState(routerState, '', `/?name=${longName}`);

    normalizeNameParam();

    expect(window.history.state).toEqual(routerState);
    expect(window.location.search).toBe(`?name=${clampedName}`);
  });

  it('leaves an at-boundary or name-less URL untouched — no rewrite churn', () => {
    // Spy AFTER each URL setup — setSearch itself uses history.replaceState.
    setSearch(`?name=${'y'.repeat(49)}&index=fire-bolt`);
    const atBoundSpy = vi.spyOn(window.history, 'replaceState');
    normalizeNameParam();
    expect(atBoundSpy).not.toHaveBeenCalled();
    atBoundSpy.mockRestore();

    setSearch('?index=fire-bolt');
    const noNameSpy = vi.spyOn(window.history, 'replaceState');
    normalizeNameParam();
    expect(noNameSpy).not.toHaveBeenCalled();
    noNameSpy.mockRestore();
  });

  it('is idempotent — a second invocation (StrictMode double-effect) rewrites nothing', () => {
    setSearch(`?name=${longName}&index=fire-bolt`);
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState');

    normalizeNameParam();
    const afterFirst = window.location.search;
    normalizeNameParam();

    expect(replaceStateSpy).toHaveBeenCalledTimes(1);
    expect(window.location.search).toBe(afterFirst);
    expect(window.location.search).toBe(`?name=${clampedName}&index=fire-bolt`);
    replaceStateSpy.mockRestore();
  });

  it('encodes the rewritten value with the SAME bytes filterToParams serializes', () => {
    // The share row serializes via filterToParams (URLSearchParams.toString
    // — application/x-www-form-urlencoded, spaces as '+'). The normalization
    // must agree byte-for-byte or the address bar and the copied link would
    // disagree about the same filter.
    const spaced = 'fire bolt '.repeat(7); // 70 chars -> clamps to 49
    setSearch(`?name=${encodeURIComponent(spaced)}`);

    normalizeNameParam();

    const clamped = spaced.slice(0, 49);
    // filterToParams emits name first (FILTER_PARAM_KEYS order).
    const shareNameParam = filterToParams({ ...DEFAULTS, name: clamped }).split('&')[0];
    expect(shareNameParam).toBe(`name=${clamped.replace(/ /g, '+')}`);
    expect(window.location.search).toBe(`?${shareNameParam}`);
  });
});