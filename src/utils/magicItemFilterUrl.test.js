// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi } from 'vitest';
import { filterToParams, paramsToFilter, resetUrlParams } from './magicItemFilterUrl';
import {
    MAGIC_ITEM_RARITY_OPTIONS,
    MAGIC_ITEM_TYPE_OPTIONS,
    MAGIC_ITEM_ATTUNEMENT_OPTIONS
} from './magicItemFilterOptions';

// This module is lane CONFIG wiring (keys + vocabularies) over the shared
// createLaneFilterUrl factory. The factory contract itself (serialize every
// key in share order — locked end-to-end by MagicItems.shareUrl.test.jsx's
// exact share-URL assertion, strip with ?index= preservation and
// non-mutation, hasFilterParams presence, the legacy 'Bookmarked'
// normalization chain) is pinned for this lane by MagicItems.shareUrl.test
// .jsx and by the sibling lane files (monsterFilterUrl.test.js holds the
// factory mechanics' unit locks) — this file covers what is UNIQUE to the
// magic-items wiring, plus the two unit pins that file's Reset tests
// delegate here by name.

// Mirrors defaultFilter (src/components/magic-items/MagicItems.jsx) — the
// lane's loadMagicItemsFilter is the only caller of paramsToFilter.
const DEFAULTS = {
    bookmarked: 'All',
    attunement: 'All',
    name: '',
    rarity: 'All',
    type: 'All'
};

const search = (qs) => new URLSearchParams(qs);

describe('magicItemFilterUrl — lane wiring', () => {
    it('returns null when no filter params are present (lane falls back to the saved filter)', () => {
        expect(paramsToFilter(search(''), DEFAULTS)).toBeNull();
        expect(paramsToFilter(search('index=bag_of_holding'), DEFAULTS)).toBeNull();
    });

    // ad7bc95 parity (bug-spells-enum-filter-params-unvalidated): rarity is
    // the lane's discriminating axis — its option VALUES are the lowercase
    // rarity strings the data carries while the select LABELS are title case,
    // and the controlled <select> can only represent the values. A
    // wrong-case param ('Rare') must clamp to All exactly like garbage, or
    // URL/UI/storage drift apart.
    it('clamps a bogus rarity to the lane default (All)', () => {
        expect(paramsToFilter(search('rarity=Bogus'), DEFAULTS).rarity).toBe('All');
        expect(paramsToFilter(search('rarity=Rare'), DEFAULTS).rarity).toBe('All');
        expect(paramsToFilter(search('rarity=Very%20Rare'), DEFAULTS).rarity).toBe('All');
    });

    // The remaining select-backed axes clamp at the URL boundary to the
    // shared vocabulary, falling back to the lane default — one bogus value
    // per axis cannot produce a filter state the form's <select>s cannot
    // represent (the bookmarked axis carries BOOKMARKED_PARAM_VALUES, so
    // this also pins that wiring). Attunement values are literal text (NOT
    // true/false): the boolean strings the bookmarked axis uses are not
    // representable here.
    it('clamps a bogus value on every other enum axis to the lane defaults', () => {
        const filter = paramsToFilter(search('type=Bogus&attunement=Bogus&bookmarked=Bogus'), DEFAULTS);
        expect(filter).toEqual({ ...DEFAULTS });
        expect(paramsToFilter(search('attunement=true'), DEFAULTS).attunement).toBe('All');
    });

    // The boundary accepts EXACTLY the form's vocabulary: every option value
    // in the shared arrays passes through unchanged — form and URL boundary
    // cannot drift (rarity's option => option.value mapping wiring included).
    it('passes every shared-vocabulary value through unchanged', () => {
        MAGIC_ITEM_RARITY_OPTIONS.forEach(({ value }) => {
            expect(paramsToFilter(search(`rarity=${encodeURIComponent(value)}`), DEFAULTS).rarity).toBe(value);
        });
        MAGIC_ITEM_TYPE_OPTIONS.forEach((value) => {
            expect(paramsToFilter(search(`type=${encodeURIComponent(value)}`), DEFAULTS).type).toBe(value);
        });
        MAGIC_ITEM_ATTUNEMENT_OPTIONS.forEach((value) => {
            expect(paramsToFilter(search(`attunement=${encodeURIComponent(value)}`), DEFAULTS).attunement).toBe(value);
        });
    });

    // One round-trip pins the rest of the boundary contract for this lane's
    // all-string (no numericKeys) axes: well-ranged params pass through and
    // defaults fill in, the over-length ?name= clamps to MAX_NAME_LENGTH,
    // filterToParams serializes every key, and a re-parse of the serialized
    // form is identical (garbage never returns via the share row).
    it('round-trips a filter with an over-length name identically', () => {
        const clamped = paramsToFilter(
            search(`name=${'z'.repeat(60)}&rarity=very%20rare&type=Potion&attunement=Required`),
            DEFAULTS
        );
        expect(clamped.name).toHaveLength(49);
        expect(clamped.rarity).toBe('very rare');
        expect(clamped.attunement).toBe('Required');
        expect(clamped.bookmarked).toBe('All');
        const reparsed = paramsToFilter(search(filterToParams(clamped)), DEFAULTS);
        expect(reparsed).toEqual(clamped);
    });

    // The no-churn guard, delegated here by MagicItems.shareUrl.test.jsx: a
    // lane-level probe cannot observe history churn (identical params look
    // the same either way), so the typed-filter Reset guard — a clean
    // address bar gets no duplicate identical history entry — lives only at
    // this unit level for the magic-items lane.
    it('resetUrlParams skips the URL write when no filter params are present', () => {
        const setSearchParams = vi.fn();
        resetUrlParams(setSearchParams, search(''));
        resetUrlParams(setSearchParams, search('index=bag_of_holding'));
        expect(setSearchParams).not.toHaveBeenCalled();
    });
});