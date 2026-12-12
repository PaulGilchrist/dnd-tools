import { describe, it, expect } from 'vitest';
import { cardIndexParams, cardIndexFromParams } from './cardIndexParams';

// Card-expansion ?index= writer for the four filter lanes' expandCard
// (2026-12-12 run-60 backlog): expand merges ?index= into the existing
// params, collapse strips ONLY it — sibling params (the share-link filter
// params) survive both directions, and an index-only collapse yields the
// empty params the router renders as a clean URL (no stray "?").
describe('cardIndexParams', () => {
    it('merges ?index= into the existing params on expand', () => {
        const prev = new URLSearchParams('name=goblin&size=Small');
        expect(cardIndexParams(prev, 'goblin', true).toString()).toBe('name=goblin&size=Small&index=goblin');
    });

    it('replaces an existing ?index= on expand (re-targeting a different card)', () => {
        const prev = new URLSearchParams('name=goblin&index=orc');
        expect(cardIndexParams(prev, 'goblin', true).toString()).toBe('name=goblin&index=goblin');
    });

    it('strips ONLY ?index= on collapse — sibling filter params survive', () => {
        const prev = new URLSearchParams('name=goblin&size=Small&index=goblin');
        expect(cardIndexParams(prev, 'goblin', false).toString()).toBe('name=goblin&size=Small');
    });

    it('collapsing an index-only URL yields empty params (clean-URL contract)', () => {
        const prev = new URLSearchParams('index=goblin');
        expect(cardIndexParams(prev, 'goblin', false).toString()).toBe('');
    });

    it('expanding an index-only URL keeps the clean single-param shape', () => {
        const prev = new URLSearchParams();
        expect(cardIndexParams(prev, 'goblin', true).toString()).toBe('index=goblin');
    });

    it('does not mutate the input params', () => {
        const prev = new URLSearchParams('name=goblin&index=orc');
        cardIndexParams(prev, 'goblin', true);
        cardIndexParams(prev, 'goblin', false);
        expect(prev.toString()).toBe('name=goblin&index=orc');
    });
});

// Read side of the contract (2026-12-12 run-61 backlog): the lanes DERIVE the
// shown card from ?index= — never copy it into state — so the URL is the
// source of truth for expansion on Back/Forward (a state copy diverged from
// the address bar: Back to a param-less entry left the card expanded).
describe('cardIndexFromParams', () => {
    it('returns the ?index= value', () => {
        expect(cardIndexFromParams(new URLSearchParams('name=goblin&index=goblin'))).toBe('goblin');
    });

    it('returns "" when no ?index= is present (Back to a param-less entry collapses)', () => {
        expect(cardIndexFromParams(new URLSearchParams('name=goblin&size=Small'))).toBe('');
        expect(cardIndexFromParams(new URLSearchParams())).toBe('');
    });

    it('normalizes spaces and + to hyphens (card-index form)', () => {
        expect(cardIndexFromParams(new URLSearchParams('index=bag of beans'))).toBe('bag-of-beans');
        expect(cardIndexFromParams(new URLSearchParams('index=bag+of+beans'))).toBe('bag-of-beans');
    });

    it('is a pure derivation — the input params are untouched and repeatable', () => {
        const params = new URLSearchParams('index=goblin');
        expect(cardIndexFromParams(params)).toBe('goblin');
        expect(cardIndexFromParams(params)).toBe('goblin');
        expect(params.toString()).toBe('index=goblin');
    });
});
