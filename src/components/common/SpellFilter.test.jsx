// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SpellFilter from './SpellFilter';
import { CASTING_TIME_OPTIONS, CLASS_OPTIONS, STATUS_OPTIONS } from '../../utils/spellFilterOptions';

describe('SpellFilter', () => {
   const defaultFilter = {
      castingTime: 'All',
      class: 'All',
      levelMin: 0,
      levelMax: 9,
      name: '',
      status: 'All',
      bookmarked: 'All',
   };

   // Every control routes through handleChange → onFilterChange({ ...filter,
   // [field]: value }). Full-object equality pins the spread contract too: a
   // handler that dropped the untouched fields would break the lane's
   // setFilter replace semantics. Each render also proves the control exists
   // (a removed input fails the querySelector).
   const FIELD_CHANGES = [
      { field: 'name', value: 'fire', expected: 'fire' },
      { field: 'class', value: 'Wizard', expected: 'Wizard' },
      { field: 'levelMin', value: '3', expected: 3 },
      { field: 'levelMax', value: '5', expected: 5 },
      { field: 'castingTime', value: 'Ritual', expected: 'Ritual' },
      { field: 'status', value: 'Known', expected: 'Known' },
      { field: 'bookmarked', value: 'false', expected: 'false' },
   ];

   it.each(FIELD_CHANGES)('emits $field changes through onFilterChange', ({ field, value, expected }) => {
      const onFilterChange = vi.fn();
      render(<SpellFilter filter={defaultFilter} onFilterChange={onFilterChange} />);

      fireEvent.change(document.querySelector(`[name="${field}"]`), { target: { value } });

      expect(onFilterChange).toHaveBeenCalledWith({ ...defaultFilter, [field]: expected });
   });

   // A cleared levelMax input falls back to the 9 default (parseInt('') || 9).
   // filterUrl.test.js mirrors this exact handler at the URL boundary — this
   // pin keeps the two from drifting. Rendered over levelMax: 5 so the
   // fallback is observable (not equal to the incoming value).
   it('falls back to 9 when the levelMax input is cleared', () => {
      const onFilterChange = vi.fn();
      render(<SpellFilter filter={{ ...defaultFilter, levelMax: 5 }} onFilterChange={onFilterChange} />);

      fireEvent.change(document.querySelector('[name="levelMax"]'), { target: { value: '' } });

      expect(onFilterChange).toHaveBeenCalledWith({ ...defaultFilter, levelMax: 9 });
   });

   it('displays current filter values', () => {
      const filter = { ...defaultFilter, name: 'fireball', class: 'Wizard' };
      render(<SpellFilter filter={filter} onFilterChange={() => {}} />);

      expect(screen.getByLabelText('Name')).toHaveValue('fireball');
      expect(document.querySelector('select[name="class"]')).toHaveValue('Wizard');
   });

   // The length alert is defense-in-depth (filterName.js): typing and every
   // load path clamp to MAX_NAME_LENGTH, but an over-length value injected
   // via the filter prop must still surface the error.
   it('shows the length error for an over-bound name in the filter prop', () => {
      render(<SpellFilter filter={{ ...defaultFilter, name: 'A'.repeat(50) }} onFilterChange={() => {}} />);

      expect(screen.getByText('Name should be less than 50 characters')).toBeInTheDocument();
   });

   // Boundary alignment (2026-12-10 QA): the alert fires at length >= 50, so
   // the input's maxLength is MAX_NAME_LENGTH (49) — typing can never
   // produce the alert state, and the max typeable length renders clean.
   it('caps typing at the 49-char validation bound, where no error renders', () => {
      render(<SpellFilter filter={defaultFilter} onFilterChange={() => {}} />);

      const input = screen.getByLabelText('Name');
      expect(input).toHaveAttribute('maxlength', '49');

      fireEvent.change(input, { target: { value: 'A'.repeat(49) } });
      expect(screen.queryByText('Name should be less than 50 characters')).not.toBeInTheDocument();
   });

   // The pattern mirrors characters that actually appear in spell names
   // (letters, space, apostrophe, slash). The behavioral contract is
   // validity — not the regex text — so a refactor that keeps spell-name
   // characters valid does not fail here.
   it.each([
      ["Bigby's Hand", true],
      ['!!!', false],
   ])('name "%s" validates: %s', (name, valid) => {
      render(<SpellFilter filter={{ ...defaultFilter, name }} onFilterChange={() => {}} />);

      expect(screen.getByLabelText('Name').validity.valid).toBe(valid);
   });

   // Filtering is live on change; an implicit submit (Enter in a text input)
   // must never reload the SPA.
   it('prevents implicit form submission so Enter never reloads the SPA', () => {
      render(<SpellFilter filter={defaultFilter} onFilterChange={() => {}} />);

      const form = document.querySelector('form');
      const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
      form.dispatchEvent(submitEvent);
      expect(submitEvent.defaultPrevented).toBe(true);
   });

   // Bookmarked filter (2026-12-11 parity work): the same 3-option contract
   // as the sibling lanes (monsters/magic-items/equipment) via the shared
   // SelectFilter + BOOKMARKED_FILTER_OPTIONS. bookmarkedFilter.test.js
   // defers the option-vocabulary pin to the lane form tests — this is the
   // spells-lane pin. The change path rides the field-change table above.
   it('bookmarked select offers the sibling lanes\' three options', () => {
      render(<SpellFilter filter={defaultFilter} onFilterChange={() => {}} />);

      const select = document.querySelector('select[name="bookmarked"]');
      expect(select.options.length).toBe(3);
      expect(Array.from(select.options).map((o) => o.value)).toEqual(['All', 'true', 'false']);
      expect(Array.from(select.options).map((o) => o.textContent)).toEqual(['All', 'Bookmarked Only', 'Not Bookmarked']);
   });

   it('reflects the bookmarked filter values in the select', () => {
      const trueRender = render(<SpellFilter filter={{ ...defaultFilter, bookmarked: 'true' }} onFilterChange={() => {}} />);
      expect(trueRender.container.querySelector('select[name="bookmarked"]')).toHaveValue('true');

      const falseRender = render(<SpellFilter filter={{ ...defaultFilter, bookmarked: 'false' }} onFilterChange={() => {}} />);
      expect(falseRender.container.querySelector('select[name="bookmarked"]')).toHaveValue('false');
   });

   it("legacy 'Bookmarked' value displays as Bookmarked Only ('true'), not 'All'", () => {
      // The lane normalizes the legacy value to 'true' on load; the
      // form's display-level normalize is defense-in-depth, so the select
      // reads back 'true' instead of falling back to index 0 ("All") and
      // contradicting the list. No option carries the raw legacy value.
      // Spells.test.jsx cannot catch a regression here: the lane normalizes
      // before the form ever sees the value.
      const { container } = render(<SpellFilter filter={{ ...defaultFilter, bookmarked: 'Bookmarked' }} onFilterChange={() => {}} />);

      const select = container.querySelector('select[name="bookmarked"]');
      expect(Array.from(select.options).map((o) => o.value)).not.toContain('Bookmarked');
      expect(select).toHaveValue('true');
      expect(select.options[select.selectedIndex].textContent).toBe('Bookmarked Only');
   });

   // Shared enum-vocabulary lock (bug-spells-enum-filter-params-unvalidated):
   // the class/castingTime/status selects render from the SAME option arrays
   // the URL boundary (filterUrl.js paramsToFilter) clamps against —
   // spellFilterOptions.js. The form and the URL boundary cannot drift: a
   // future change that reverts the form to a hardcoded list differing from
   // the shared vocabulary fails these assertions.
   it.each([
      ['class', CLASS_OPTIONS],
      ['castingTime', CASTING_TIME_OPTIONS],
      ['status', STATUS_OPTIONS],
   ])('%s select offers exactly the shared vocabulary', (name, options) => {
      render(<SpellFilter filter={defaultFilter} onFilterChange={() => {}} />);

      const select = document.querySelector(`select[name="${name}"]`);
      expect(Array.from(select.options).map((o) => o.value)).toEqual(options);
   });
});
