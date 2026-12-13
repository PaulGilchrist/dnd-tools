// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { cardIndexParams, cardIndexFromParams } from './cardIndexParams';

// Card-expansion ?index= writer for the four filter lanes' expandCard
// (2026-12-12 run-60 backlog): expand merges ?index= into the existing
// params, collapse strips ONLY it — sibling params (the share-link filter
// params) survive both directions, and an index-only collapse yields the
// empty params the router renders as a clean URL (no stray "?").
describe('cardIndexParams', () => {
    it('expand merges or replaces ?index= while preserving sibling filter params', () => {
        const merge = cardIndexParams(new URLSearchParams('name=goblin&size=Small'), 'goblin', true);
        expect(merge.toString()).toBe('name=goblin&size=Small&index=goblin');

        const replace = cardIndexParams(new URLSearchParams('name=goblin&index=orc'), 'goblin', true);
        expect(replace.toString()).toBe('name=goblin&index=goblin');

        const fromEmpty = cardIndexParams(new URLSearchParams(), 'goblin', true);
        expect(fromEmpty.toString()).toBe('index=goblin');
    });

    it('collapse strips ONLY ?index= — an index-only URL collapses to empty params (clean-URL contract)', () => {
        const withSiblings = cardIndexParams(new URLSearchParams('name=goblin&size=Small&index=goblin'), 'goblin', false);
        expect(withSiblings.toString()).toBe('name=goblin&size=Small');

        const indexOnly = cardIndexParams(new URLSearchParams('index=goblin'), 'goblin', false);
        expect(indexOnly.toString()).toBe('');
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
    it('returns the ?index= value, or "" when absent (Back to a param-less entry collapses)', () => {
        expect(cardIndexFromParams(new URLSearchParams('name=goblin&index=goblin'))).toBe('goblin');
        expect(cardIndexFromParams(new URLSearchParams('name=goblin&size=Small'))).toBe('');
        expect(cardIndexFromParams(new URLSearchParams())).toBe('');
    });

    it('normalizes spaces and + to hyphens (card-index form)', () => {
        expect(cardIndexFromParams(new URLSearchParams('index=bag of beans'))).toBe('bag-of-beans');
        expect(cardIndexFromParams(new URLSearchParams('index=bag+of+beans'))).toBe('bag-of-beans');
    });
});
