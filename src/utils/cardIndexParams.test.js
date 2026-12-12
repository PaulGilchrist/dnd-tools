import { describe, it, expect } from 'vitest';
import { cardIndexParams } from './cardIndexParams';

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
