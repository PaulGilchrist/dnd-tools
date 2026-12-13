// @maintained-by-ai 2026-12-12
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MonsterAbilityScores from './MonsterAbilityScores';

describe('MonsterAbilityScores', () => {
   const createMonster = (overrides = {}) => ({
      abilityScores: {
         str: 18,
         dex: 14,
         con: 16,
         int: 10,
         wis: 12,
         cha: 8
        },
      abilityScoreModifiers: {
         str: 4,
         dex: 2,
         con: 3,
         int: 0,
         wis: 1,
         cha: -1
          },
             ...overrides,
             });

   it.each([
      ['monster is missing', undefined],
      ['monster is null', null],
      ['monster has no abilityScores', {}],
   ])('returns null when %s', (_label, monster) => {
      const { container } = render(<MonsterAbilityScores monster={monster} />);
      expect(container.firstChild).toBeNull();
      });

   it('renders no rows when abilityScores is an empty object', () => {
      // run1#40: the section guard only checked abilityScores existence, so
      // abilityScores: {} passed it and every row rendered as " (0)" — React
      // renders an absent score child as empty, never as the literal
      // "undefined", so the dangling artifact is the "(0)" modifier text.
      const { container } = render(
         <MonsterAbilityScores monster={createMonster({ abilityScores: {} })} />
      );
      expect(container.querySelectorAll('.ability')).toHaveLength(0);
      expect(container.textContent).not.toContain('undefined');
      expect(container.textContent).not.toMatch(/\(\d/);
      ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'].forEach((name) => {
         expect(screen.queryByText(name)).not.toBeInTheDocument();
      });
      });

   it('renders only the rows whose ability score is present', () => {
      // Partial-shape pin for the per-row guard: a defined score renders its
      // row (with its modifier); absent scores are skipped, not dangled.
      const { container } = render(
         <MonsterAbilityScores monster={createMonster({ abilityScores: { str: 18 } })} />
      );
      expect(container.querySelectorAll('.ability')).toHaveLength(1);
      expect(screen.getByText('STR')).toBeInTheDocument();
      expect(screen.getByText('18 (+4)')).toBeInTheDocument();
      ['DEX', 'CON', 'INT', 'WIS', 'CHA'].forEach((name) => {
         expect(screen.queryByText(name)).not.toBeInTheDocument();
      });
      expect(container.textContent).not.toContain('undefined');
      });

   it('displays all six abilities with their scores and signed modifiers', () => {
      const monster = createMonster();
      render(<MonsterAbilityScores monster={monster} />);
      expect(screen.getByText('STR')).toBeInTheDocument();
      expect(screen.getByText('DEX')).toBeInTheDocument();
      expect(screen.getByText('CON')).toBeInTheDocument();
      expect(screen.getByText('INT')).toBeInTheDocument();
      expect(screen.getByText('WIS')).toBeInTheDocument();
      expect(screen.getByText('CHA')).toBeInTheDocument();
      // Each row renders "score (modifier)": positive gets +, negative gets -, zero gets no sign
      expect(screen.getByText('18 (+4)')).toBeInTheDocument();
      expect(screen.getByText('14 (+2)')).toBeInTheDocument();
      expect(screen.getByText('16 (+3)')).toBeInTheDocument();
      expect(screen.getByText('10 (0)')).toBeInTheDocument();
      expect(screen.getByText('12 (+1)')).toBeInTheDocument();
      expect(screen.getByText('8 (-1)')).toBeInTheDocument();
      });

   it('defaults modifiers to 0 when abilityScoreModifiers is missing', () => {
      const monster = createMonster({ abilityScoreModifiers: null });
      render(<MonsterAbilityScores monster={monster} />);
      expect(screen.getAllByText(/\(0\)/)).toHaveLength(6);
      });

   it('defaults individual modifiers to 0 when only some are provided', () => {
      const monster = createMonster({ abilityScoreModifiers: { str: 4 } });
      render(<MonsterAbilityScores monster={monster} />);
      expect(screen.getByText('18 (+4)')).toBeInTheDocument();
      expect(screen.getAllByText(/\(0\)/)).toHaveLength(5);
      });
});