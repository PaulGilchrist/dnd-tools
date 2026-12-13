// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useUrlFilterReapply } from './useUrlFilterReapply';

// Kernel lock for the shared Back/Forward re-apply hook (extracted from the
// spells-private useUrlFilterReapply, acc4acc, for the sibling lanes' Back-
// filter parity — 2026-12-12 run-53 backlog). The lane-level contracts are
// locked by the * .backNavFilter.test.jsx files; this file locks the hook's
// own mechanics on a minimal two-axis lane config: name (string) + levelMax
// (numeric — pins the bail-out's String compare against URL-derived numbers
// and storage-derived strings). No router needed: the hook takes searchParams
// directly, so the tests drive the location change via rerender.
const DEFAULTS = { name: '', levelMax: 9 };

const hasFilterParams = vi.fn((searchParams) => searchParams.get('name') !== null);
const loadFilter = vi.fn((filterKey, searchParams) => ({
    name: searchParams.get('name') ?? '',
    levelMax: Number(searchParams.get('levelMax') ?? 9)
}));

function setup(initialParams) {
    const setFilter = vi.fn();
    const { rerender } = renderHook(
        ({ params }) => useUrlFilterReapply({
            filterKey: 'qaFilter',
            searchParams: params,
            setFilter,
            hasFilterParams,
            loadFilter,
            defaults: DEFAULTS
        }),
        { initialProps: { params: initialParams } }
    );
    return { setFilter, rerender };
}

// Apply the functional updater the hook handed to setFilter to `prev` — the
// bail-out/idempotency contract lives inside the updater.
const applyUpdater = (setFilter, prev) => setFilter.mock.calls[0][0](prev);

describe('useUrlFilterReapply — shared Back/Forward URL-filter re-apply', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('stays inert when the URL carries no filter params (the typed-filter path never carries them)', () => {
        const { setFilter } = setup(new URLSearchParams('index=bear'));

        expect(setFilter).not.toHaveBeenCalled();
        expect(loadFilter).not.toHaveBeenCalled();
    });

    it('re-applies the loader-derived filter on a param-carrying URL, passing filterKey through', () => {
        const params = new URLSearchParams('name=zzqx');
        const { setFilter } = setup(params);

        expect(setFilter).toHaveBeenCalledTimes(1);
        expect(loadFilter).toHaveBeenCalledWith('qaFilter', params);
        expect(applyUpdater(setFilter, { name: 'stale', levelMax: 9 })).toEqual({ name: 'zzqx', levelMax: 9 });
    });

    // The bail-out compares field-wise with String(): an already-matching
    // filter returns prev by identity (no state/storage churn on mount,
    // StrictMode re-run, or re-apply-then-noop), and URL-derived numbers (9)
    // equal storage-derived strings ('9') — a mount load must not re-set
    // state just because the untrusted path produced a different JS type.
    it('equality bail-out returns prev by identity, crossing numeric/string types', () => {
        const { setFilter } = setup(new URLSearchParams('name=zzqx'));

        const same = { name: 'zzqx', levelMax: 9 };
        expect(applyUpdater(setFilter, same)).toBe(same);

        const stringified = { name: 'zzqx', levelMax: '9' };
        expect(applyUpdater(setFilter, stringified)).toBe(stringified);
    });

    it('re-runs on a location change — a new param-carrying searchParams re-derives (the Back vehicle)', () => {
        const { setFilter, rerender } = setup(new URLSearchParams('index=bear'));
        expect(setFilter).not.toHaveBeenCalled();

        rerender({ params: new URLSearchParams('name=gob') });

        expect(setFilter).toHaveBeenCalledTimes(1);
        expect(applyUpdater(setFilter, { name: '', levelMax: 9 })).toEqual({ name: 'gob', levelMax: 9 });
    });

    // Divergence-guard locks (bug-url-filter-reapply-stomps-typed-refinements):
    // the lanes' ?index= writers (cardIndexParams merge/strip) re-fire this
    // effect on every card expand/collapse, and the loader's URL branch wins
    // — so a location whose derived filter EQUALS the last URL-derived load's
    // carries nothing new to apply. Re-applying it would re-derive the stale
    // URL filter and stomp a typed refinement made since (the expand-click
    // stomp: typed state + persisted key discarded, clicked card hidden). The
    // guard must distinguish "location moved to a DIFFERENT filter entry"
    // (re-apply — the Back/Forward contract) from "location moved only in
    // ?index=" (bail — the typed path survives).

    it('a location change that only moves ?index= does NOT re-apply (expand merge, then collapse strip)', () => {
        const { setFilter, rerender } = setup(new URLSearchParams('name=zzqx'));
        expect(setFilter).toHaveBeenCalledTimes(1); // the mount re-apply only

        // The expand-card merge write: same filter params, ?index= added —
        // the derived filter is unchanged, so nothing new to apply.
        rerender({ params: new URLSearchParams('name=zzqx&index=bear') });
        expect(setFilter).toHaveBeenCalledTimes(1);

        // The collapse write strips ?index= back off — still no re-apply.
        rerender({ params: new URLSearchParams('name=zzqx') });
        expect(setFilter).toHaveBeenCalledTimes(1);
    });

    it('a location change onto a DIFFERENT filter entry DOES re-apply — the guard never defeats the Back/Forward contract', () => {
        const { setFilter, rerender } = setup(new URLSearchParams('name=zzqx'));
        expect(setFilter).toHaveBeenCalledTimes(1);

        rerender({ params: new URLSearchParams('name=gob') });

        expect(setFilter).toHaveBeenCalledTimes(2);
        // The second re-apply's updater hands the stale (zzqx) state to the
        // gob-derived filter — the functional updater swaps it in.
        expect(setFilter.mock.calls[1][0]({ name: 'zzqx', levelMax: 9 })).toEqual({ name: 'gob', levelMax: 9 });
    });

    it('a param-less location RESETS the guard — returning onto the param entry re-applies (Reset → Back)', () => {
        const { setFilter, rerender } = setup(new URLSearchParams('name=zzqx'));
        expect(setFilter).toHaveBeenCalledTimes(1);

        // Reset strips the filter params — the stripped URL is a NEW history
        // entry; the param-less location carries no filter to apply.
        rerender({ params: new URLSearchParams('') });
        expect(setFilter).toHaveBeenCalledTimes(1);

        // Back onto the param-carrying entry: the guard was reset by the
        // param-less location, so the re-apply contract holds — the URL
        // filter is applied again (the reset defaults are stale).
        rerender({ params: new URLSearchParams('name=zzqx') });
        expect(setFilter).toHaveBeenCalledTimes(2);
        expect(setFilter.mock.calls[1][0]({ name: '', levelMax: 9 })).toEqual({ name: 'zzqx', levelMax: 9 });
    });

    // The documented scope limit (spells bug file): the effect is a no-op
    // WITHOUT filter params — Forward onto the Reset-stripped entry leaves
    // the re-applied filter in place instead of re-deriving from storage
    // (which would fight the typed-filter path).
    it('stays inert on a param-less location change after a re-apply (no storage re-derive)', () => {
        const { setFilter, rerender } = setup(new URLSearchParams('name=zzqx'));
        expect(setFilter).toHaveBeenCalledTimes(1);

        rerender({ params: new URLSearchParams('') });

        expect(setFilter).toHaveBeenCalledTimes(1);
    });
});
