import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import MonsterReactions from './MonsterReactions';

vi.mock('../../utils/htmlUtils', () => ({
   renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

describe('MonsterReactions', () => {
   const createReaction = (overrides = {}) => ({
      name: 'Fire Breath',
      trigger: 'A creature moves within 15 feet',
      renderDescription: vi.fn(() => ({ __html: '10 fire damage' })),
           ...overrides,
           });

   const createMonster = (overrides = {}) => ({
      reactions: [createReaction()],
           ...overrides,
           });

   it('returns null when monster is not provided', () => {
      const { container } = render(<MonsterReactions monster={null} />);
      expect(container.firstChild).toBeNull();
         });

   it('returns null when reactions is not provided', () => {
      const { container } = render(<MonsterReactions monster={{}} />);
      expect(container.firstChild).toBeNull();
         });

   it('returns null when reactions is empty', () => {
      const { container } = render(<MonsterReactions monster={{ reactions: [] }} />);
      expect(container.firstChild).toBeNull();
         });

   it('displays reactions when present', () => {
      const monster = createMonster();
      render(<MonsterReactions monster={monster} />);
      expect(screen.getByText(/Fire Breath/)).toBeInTheDocument();
         });

   it('displays reaction trigger', () => {
      const monster = createMonster();
      render(<MonsterReactions monster={monster} />);
      expect(screen.getByText(/A creature moves within 15 feet/)).toBeInTheDocument();
         });

   it('handles reaction without trigger', () => {
      const reaction = createReaction({ trigger: null });
      const monster = createMonster({ reactions: [reaction] });
      render(<MonsterReactions monster={monster} />);
      expect(screen.getByText(/Fire Breath/)).toBeInTheDocument();
         });

   it('handles multiple reactions', () => {
      const reactions = [
         createReaction({ name: 'Reaction 1' }),
         createReaction({ name: 'Reaction 2' })
           ];
      const monster = createMonster({ reactions });
      render(<MonsterReactions monster={monster} />);
      expect(screen.getByText(/Reaction 1/)).toBeInTheDocument();
      expect(screen.getByText(/Reaction 2/)).toBeInTheDocument();
         });

   it('handles reaction without renderDescription', () => {
      const reaction = createReaction({ renderDescription: null });
      const monster = createMonster({ reactions: [reaction] });
      render(<MonsterReactions monster={monster} />);
      expect(screen.getByText(/Fire Breath/)).toBeInTheDocument();
         });

   // bug-monster-reactions-usage-sentinel regression: the reactions section never rendered
   // UsageBadge, so the machine-readable `uses` sentinel reached the page ("Uses: 999" on 33
   // at-will reactions) while the human-readable `usage` ("At Will") was skipped by the clause
   // builder and shown nowhere. The badge now owns `usage`, exactly like MonsterActions.
   it('renders the usage badge and never the uses sentinel', () => {
      const reaction = createReaction({
         name: 'Parry',
         usage: 'At Will',
         uses: 999,
         maxUses: 999,
      });
      const monster = createMonster({ reactions: [reaction] });
      const { container } = render(<MonsterReactions monster={monster} />);
      expect(container.textContent).toContain('(At Will)');
      expect(container.textContent).not.toContain('999');
   });

   it('renders an object usage value through the badge', () => {
      const reaction = createReaction({
         name: 'Counterspell',
         usage: { type: 'per day', times: 1 },
         uses: 1,
      });
      const monster = createMonster({ reactions: [reaction] });
      const { container } = render(<MonsterReactions monster={monster} />);
      expect(container.textContent).toContain('(1/Day)');
      expect(container.textContent).not.toContain('Uses: 1');
   });

   // The one uses-only reaction in the data (sphinx-of-wonder "Burst of Ingenuity") must keep
   // rendering its count — there is no badge text to replace it.
   it('still renders the uses clause when there is no usage', () => {
      const reaction = createReaction({ name: 'Burst of Ingenuity', uses: 2 });
      const monster = createMonster({ reactions: [reaction] });
      const { container } = render(<MonsterReactions monster={monster} />);
      expect(container.textContent).toContain('Uses: 2');
   });
});