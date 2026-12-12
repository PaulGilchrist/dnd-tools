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

   it('renders all filter inputs', () => {
      render(<SpellFilter filter={defaultFilter} onFilterChange={() => {}} />);

      expect(screen.getByLabelText('Name')).toBeInTheDocument();
      expect(screen.getByText('Class')).toBeInTheDocument();
      expect(screen.getByText('Level Range')).toBeInTheDocument();
      expect(screen.getByText('Casting Time')).toBeInTheDocument();
      expect(screen.getByText('Status')).toBeInTheDocument();
      expect(screen.getByText('Bookmarked')).toBeInTheDocument();
   });

   it('displays current filter values', () => {
      const filter = { ...defaultFilter, name: 'fireball', class: 'Wizard' };
      render(<SpellFilter filter={filter} onFilterChange={() => {}} />);

      expect(screen.getByLabelText('Name')).toHaveValue('fireball');
      const classSelect = document.querySelector('select[name="class"]');
      expect(classSelect).toHaveValue('Wizard');
   });

   it('calls onFilterChange when name input changes', () => {
      const onFilterChange = vi.fn();
      render(<SpellFilter filter={defaultFilter} onFilterChange={onFilterChange} />);

      fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'fire' } });

      expect(onFilterChange).toHaveBeenCalledWith(
         expect.objectContaining({ name: 'fire' })
      );
   });

   it('calls onFilterChange when class select changes', () => {
      const onFilterChange = vi.fn();
      render(<SpellFilter filter={defaultFilter} onFilterChange={onFilterChange} />);

      fireEvent.change(document.querySelector('select[name="class"]'), { target: { value: 'Wizard' } });

      expect(onFilterChange).toHaveBeenCalledWith(
         expect.objectContaining({ class: 'Wizard' })
      );
   });

   it('calls onFilterChange when level min changes', () => {
      const onFilterChange = vi.fn();
      render(<SpellFilter filter={defaultFilter} onFilterChange={onFilterChange} />);

      const levelMinInput = document.querySelector('input[name="levelMin"]');
      fireEvent.change(levelMinInput, { target: { value: '3' } });

      expect(onFilterChange).toHaveBeenCalledWith(
         expect.objectContaining({ levelMin: 3 })
      );
   });

   it('calls onFilterChange when casting time changes', () => {
      const onFilterChange = vi.fn();
      render(<SpellFilter filter={defaultFilter} onFilterChange={onFilterChange} />);

      fireEvent.change(document.querySelector('select[name="castingTime"]'), { target: { value: 'Action' } });

      expect(onFilterChange).toHaveBeenCalledWith(
         expect.objectContaining({ castingTime: 'Action' })
      );
   });

   it('shows error when name is too long', () => {
      const longName = 'A'.repeat(50);
      const filter = { ...defaultFilter, name: longName };
      render(<SpellFilter filter={filter} onFilterChange={() => {}} />);

      expect(screen.getByText('Name should be less than 50 characters')).toBeInTheDocument();
   });

   // Boundary alignment (2026-12-10 QA): the alert fires at length >= 50, so
   // the input's maxLength is MAX_NAME_LENGTH (49) — typing can never
   // produce the alert state, and the max typeable length renders clean.
   it('renders the name input with maxLength aligned to the validation bound (49)', () => {
      render(<SpellFilter filter={defaultFilter} onFilterChange={() => {}} />);

      expect(screen.getByLabelText('Name')).toHaveAttribute('maxlength', '49');
   });

   it('shows no error at the maximum typeable length (49 chars)', () => {
      const maxName = 'A'.repeat(49);
      const onFilterChange = vi.fn();
      render(<SpellFilter filter={defaultFilter} onFilterChange={onFilterChange} />);

      fireEvent.change(screen.getByLabelText('Name'), { target: { value: maxName } });

      expect(onFilterChange).toHaveBeenCalledWith(
         expect.objectContaining({ name: maxName })
      );
      expect(screen.queryByText('Name should be less than 50 characters')).not.toBeInTheDocument();
   });

   it('handles missing onFilterChange callback', () => {
      render(<SpellFilter filter={defaultFilter} />);

      expect(() => {
         fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'test' } });
      }).not.toThrow();
   });

   it('keeps the name pattern in sync with characters that appear in spell names', () => {
      render(<SpellFilter filter={{ ...defaultFilter, name: "Bigby's Hand" }} onFilterChange={() => {}} />);

      const input = screen.getByLabelText('Name');
      expect(input).toHaveAttribute('pattern', String.raw`[A-Za-z '\/]+`);
      expect(input.validity.valid).toBe(true);
   });

   it('marks names with characters outside spell-name data invalid', () => {
      render(<SpellFilter filter={{ ...defaultFilter, name: '!!!' }} onFilterChange={() => {}} />);

      expect(screen.getByLabelText('Name').validity.valid).toBe(false);
   });

   it('prevents implicit form submission so Enter never reloads the SPA', () => {
      render(<SpellFilter filter={defaultFilter} onFilterChange={() => {}} />);

      const form = document.querySelector('form');
      const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
      form.dispatchEvent(submitEvent);
      expect(submitEvent.defaultPrevented).toBe(true);
   });

   // Bookmarked filter (2026-12-11 parity work): the same 3-option contract
   // as the sibling lanes (monsters/magic-items/equipment) — All / 'true'
   // (Bookmarked Only) / 'false' (Not Bookmarked) via the shared SelectFilter
   // + BOOKMARKED_FILTER_OPTIONS. Mirrors EquipmentFilterForm.test.jsx.
   describe('bookmarked filter', () => {
      it('calls onFilterChange when bookmarked changes', () => {
         const onFilterChange = vi.fn();
         render(<SpellFilter filter={defaultFilter} onFilterChange={onFilterChange} />);

         fireEvent.change(document.querySelector('select[name="bookmarked"]'), { target: { value: 'false' } });

         expect(onFilterChange).toHaveBeenCalledWith(
            expect.objectContaining({ bookmarked: 'false' })
         );
      });

      it('bookmarked select offers the sibling lanes\' three options', () => {
         render(<SpellFilter filter={defaultFilter} onFilterChange={() => {}} />);

         const select = document.querySelector('select[name="bookmarked"]');
         expect(select.options.length).toBe(3);
         expect(Array.from(select.options).map((o) => o.value)).toEqual(['All', 'true', 'false']);
         expect(Array.from(select.options).map((o) => o.textContent)).toEqual(['All', 'Bookmarked Only', 'Not Bookmarked']);
      });

      it('bookmarked select defaults to All', () => {
         render(<SpellFilter filter={defaultFilter} onFilterChange={() => {}} />);

         expect(document.querySelector('select[name="bookmarked"]')).toHaveValue('All');
      });

      it('reflects the bookmarked values in the select', () => {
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
         const { container } = render(<SpellFilter filter={{ ...defaultFilter, bookmarked: 'Bookmarked' }} onFilterChange={() => {}} />);

         const select = container.querySelector('select[name="bookmarked"]');
         expect(Array.from(select.options).map((o) => o.value)).not.toContain('Bookmarked');
         expect(select).toHaveValue('true');
         expect(select.options[select.selectedIndex].textContent).toBe('Bookmarked Only');
      });
   });

   // Shared enum-vocabulary lock (bug-spells-enum-filter-params-unvalidated):
   // the class/castingTime/status selects render from the SAME option arrays
   // the URL boundary (filterUrl.js paramsToFilter) clamps against —
   // spellFilterOptions.js. The form and the URL boundary cannot drift: a
   // future change that reverts the form to a hardcoded list differing from the
   // shared vocabulary fails these assertions.
   describe('shared enum vocabulary', () => {
      it('class select offers exactly CLASS_OPTIONS', () => {
         render(<SpellFilter filter={defaultFilter} onFilterChange={() => {}} />);
         const select = document.querySelector('select[name="class"]');
         expect(Array.from(select.options).map((o) => o.value)).toEqual(CLASS_OPTIONS);
      });

      it('casting time select offers exactly CASTING_TIME_OPTIONS', () => {
         render(<SpellFilter filter={defaultFilter} onFilterChange={() => {}} />);
         const select = document.querySelector('select[name="castingTime"]');
         expect(Array.from(select.options).map((o) => o.value)).toEqual(CASTING_TIME_OPTIONS);
      });

      it('status select offers exactly STATUS_OPTIONS', () => {
         render(<SpellFilter filter={defaultFilter} onFilterChange={() => {}} />);
         const select = document.querySelector('select[name="status"]');
         expect(Array.from(select.options).map((o) => o.value)).toEqual(STATUS_OPTIONS);
      });
   });
});
