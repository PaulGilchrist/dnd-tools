// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { filterSpells } from '../hooks/useSpellFilter';

// Unit-locks the pure filterSpells predicate. Lane wiring (storage keys,
// legacy 'Bookmarked' load normalization, the select) is locked in
// src/components/spells/Spells.test.jsx; the shared bookmarked predicate's
// value semantics are locked in src/utils/bookmarkedFilter.test.js — here we
// only pin that filterSpells routes into them, plus its own filter axes.

const createSpell = (overrides = {}) => ({
   index: 'test-spell',
   name: 'Fireball',
   casting_time: '1 action',
   ritual: false,
   classes: ['Wizard'],
   level: 3,
   known: false,
   prepared: false,
   bookmarked: false,
   ...overrides,
});

const createFilter = (overrides = {}) => ({
   castingTime: 'All',
   class: 'All',
   levelMin: 0,
   levelMax: 9,
   name: '',
   status: 'All',
   bookmarked: 'All',
   ...overrides,
});

describe('filterSpells', () => {
   it('passes any spell when every filter axis is a no-op default', () => {
      expect(filterSpells(createFilter(), createSpell())).toBe(true);
   });

   describe('casting time filter', () => {
      // Covers both the 5e ('1 action') and 2024 ('action') data spellings,
      // cross negatives (a spell must not leak into another quick-cast bucket),
      // and the default branch that rejects unknown filter values.
      it.each([
         ['1 action', 'Action', true],
         ['action', 'Action', true],
         ['1 bonus action', 'Bonus Action', true],
         ['bonus action', 'Bonus Action', true],
         ['1 reaction', 'Reaction', true],
         ['reaction', 'Reaction', true],
         ['1 action', 'Bonus Action', false],
         ['1 bonus action', 'Reaction', false],
         ['1 action', '1 minute', false],
      ])('casting_time %p against filter %p -> %p', (castingTime, filterValue, expected) => {
         expect(filterSpells(createFilter({ castingTime: filterValue }), createSpell({ casting_time: castingTime }))).toBe(expected);
      });

      it('Ritual accepts only ritual spells', () => {
         expect(filterSpells(createFilter({ castingTime: 'Ritual' }), createSpell({ ritual: true }))).toBe(true);
         expect(filterSpells(createFilter({ castingTime: 'Ritual' }), createSpell({ ritual: false }))).toBe(false);
      });

      it('Non-Ritual, Long Cast Time accepts long casts but not rituals or quick casts', () => {
         const filter = createFilter({ castingTime: 'Non-Ritual, Long Cast Time' });
         expect(filterSpells(filter, createSpell({ casting_time: '10 minutes' }))).toBe(true);
         expect(filterSpells(filter, createSpell({ casting_time: '10 minutes', ritual: true }))).toBe(false);
         expect(filterSpells(filter, createSpell({ casting_time: '1 action' }))).toBe(false);
         expect(filterSpells(filter, createSpell({ casting_time: '1 reaction', ritual: true }))).toBe(false);
      });
   });

   describe('class filter', () => {
      it.each([
         ['Wizard', true],
         ['Cleric', false],
      ])('class filter %p against classes [Wizard, Sorcerer] -> %p', (classFilter, expected) => {
         expect(filterSpells(createFilter({ class: classFilter }), createSpell({ classes: ['Wizard', 'Sorcerer'] }))).toBe(expected);
      });
   });

   describe('level filter', () => {
      // Both bounds are inclusive; the cantrip (level 0) is reachable at min 0.
      it.each([
         [3, 1, 5, true],
         [3, 3, 5, true],
         [5, 1, 5, true],
         [1, 3, 5, false],
         [9, 1, 5, false],
         [0, 0, 0, true],
      ])('level %p within [%p, %p] -> %p', (level, levelMin, levelMax, expected) => {
         expect(filterSpells(createFilter({ levelMin, levelMax }), createSpell({ level }))).toBe(expected);
      });
   });

   describe('name filter', () => {
      it('matches a partial name case-insensitively, in both directions', () => {
         expect(filterSpells(createFilter({ name: 'fire' }), createSpell({ name: 'Fireball' }))).toBe(true);
         expect(filterSpells(createFilter({ name: 'ICE' }), createSpell({ name: 'Fireball' }))).toBe(false);
      });
   });

   describe('status filter', () => {
      it.each([
         [{ known: true }, 'Known', true],
         [{ known: false }, 'Known', false],
         [{ known: true, prepared: true, ritual: false }, 'Prepared or Known Ritual', true],
         [{ known: true, prepared: false, ritual: true }, 'Prepared or Known Ritual', true],
         [{ known: true, prepared: false, ritual: false }, 'Prepared or Known Ritual', false],
         [{ known: false, prepared: true, ritual: false }, 'Prepared or Known Ritual', false],
      ])('spell %p against status filter %p -> %p', (spellFields, status, expected) => {
         expect(filterSpells(createFilter({ status }), createSpell(spellFields))).toBe(expected);
      });
   });

   // Bookmarked: the predicate's All/'true'/'false'/legacy-'Bookmarked'
   // semantics are locked in utils/bookmarkedFilter.test.js; what is locked
   // here is that filterSpells routes spell.bookmarked and filter.bookmarked
   // into it, including the `|| 'All'` fallback for filters persisted before
   // the bookmarked axis existed.
   describe('bookmarked filter', () => {
      it('routes the filter values into the shared bookmarked predicate', () => {
         const bookmarked = createSpell({ bookmarked: true });
         const unbookmarked = createSpell({ bookmarked: false });
         expect(filterSpells(createFilter({ bookmarked: 'true' }), bookmarked)).toBe(true);
         expect(filterSpells(createFilter({ bookmarked: 'true' }), unbookmarked)).toBe(false);
         expect(filterSpells(createFilter({ bookmarked: 'false' }), unbookmarked)).toBe(true);
         expect(filterSpells(createFilter({ bookmarked: 'false' }), bookmarked)).toBe(false);
         // Defense-in-depth: the legacy persisted literal keeps its
         // Bookmarked Only meaning even if it bypasses load normalization.
         expect(filterSpells(createFilter({ bookmarked: 'Bookmarked' }), bookmarked)).toBe(true);
         expect(filterSpells(createFilter({ bookmarked: 'Bookmarked' }), unbookmarked)).toBe(false);
      });

      it('treats a filter without the bookmarked field as All', () => {
         const filter = createFilter();
         delete filter.bookmarked;
         expect(filterSpells(filter, createSpell({ bookmarked: true }))).toBe(true);
         expect(filterSpells(filter, createSpell({ bookmarked: false }))).toBe(true);
      });
   });

   describe('combined filters', () => {
      const fullSpell = () => createSpell({
         name: 'Fireball',
         casting_time: '1 action',
         classes: ['Wizard'],
         level: 3,
         known: true,
         bookmarked: true,
      });
      const fullFilter = (overrides) => createFilter({
         castingTime: 'Action',
         class: 'Wizard',
         levelMin: 1,
         levelMax: 5,
         name: 'fire',
         status: 'Known',
         ...overrides,
      });

      it('applies every filter axis together', () => {
         expect(filterSpells(fullFilter({ bookmarked: 'true' }), fullSpell())).toBe(true);
      });

      it('rejects when one axis fails while the others pass (conjunctive semantics)', () => {
         expect(filterSpells(fullFilter({ bookmarked: 'false' }), fullSpell())).toBe(false);
      });
   });
});