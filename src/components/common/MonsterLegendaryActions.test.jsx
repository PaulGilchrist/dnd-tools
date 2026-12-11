import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import MonsterLegendaryActions from './MonsterLegendaryActions';

vi.mock('../../utils/htmlUtils', () => ({
   renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

describe('MonsterLegendaryActions', () => {
   // Real legendary-action shape: carries mechanical keys (mirrors the lich's Deathly Teleport /
   // aboleth's Lash in monsters.json — normalized by normalizeAction, which injects a
   // renderDescription function).
   const createRealAction = (overrides = {}) => ({
      name: 'Lash',
      delegates_to: 'Tentacle',
      damage_dice_primary: '2d6',
      renderDescription: vi.fn(() => ({ __html: 'The aboleth makes one Tentacle attack.' })),
      ...overrides,
   });

   // Pool-carrier pseudo-entry: raw keyset is exactly {name, uses, description} (71 of the 73
   // uses-carrying legendary items in monsters.json). Normalized, it also gets a renderDescription
   // function plus camelCase aliases whose values are undefined — both ignored structurally.
   const createPoolCarrier = (overrides = {}) => ({
      name: 'Legendary Action Uses: 3',
      uses: 3,
      description: 'The monster regains all expended uses at the start of its turns.',
      renderDescription: vi.fn(() => ({ __html: 'boilerplate' })),
      ...overrides,
   });

   const createMonster = (legendaryActions) => ({ legendaryActions });

   it('returns null when monster is not provided', () => {
      const { container } = render(<MonsterLegendaryActions monster={null} />);
      expect(container.firstChild).toBeNull();
   });

   it('returns null when legendaryActions is not provided', () => {
      const { container } = render(<MonsterLegendaryActions monster={{}} />);
      expect(container.firstChild).toBeNull();
   });

   it('returns null when legendaryActions is empty', () => {
      const { container } = render(
         <MonsterLegendaryActions monster={{ legendaryActions: [] }} />
      );
      expect(container.firstChild).toBeNull();
   });

   it('renders real legendary actions with their detail clauses', () => {
      render(<MonsterLegendaryActions monster={createMonster([createRealAction()])} />);
      expect(screen.getByText(/Lash/)).toBeInTheDocument();
      expect(screen.getByText(/Delegates to Tentacle/)).toBeInTheDocument();
   });

   it('renders the pool template for a plain pool carrier', () => {
      const monster = createMonster([
         createPoolCarrier(),
         createRealAction({ name: 'Claw Attack' }),
      ]);
      render(<MonsterLegendaryActions monster={monster} />);
      expect(
         screen.getByText(/Monster can take 3 legendary actions, only one at a time/)
      ).toBeInTheDocument();
      expect(screen.getByText(/Claw Attack/)).toBeInTheDocument();
   });

   it('suppresses the pool carrier row and never exposes a Uses clause for it', () => {
      const monster = createMonster([
         createPoolCarrier(),
         createRealAction({ name: 'Claw Attack' }),
      ]);
      const { container } = render(<MonsterLegendaryActions monster={monster} />);
      expect(screen.queryByText(/Legendary Action Uses/)).not.toBeInTheDocument();
      expect(container.textContent).not.toMatch(/Uses:/);
   });

   it('extends the pool template with the lair variant carried in the name', () => {
      const monster = createMonster([
         createPoolCarrier({
            name: 'Legendary Action Uses: 3 (4 in Lair)',
            description: 'In its lair the monster has 4 uses.',
         }),
         createRealAction(),
      ]);
      render(<MonsterLegendaryActions monster={monster} />);
      const sentence = screen.getByText(/Monster can take 3 legendary actions/).textContent;
      expect(sentence).toContain('(4 in Lair)');
      expect(sentence).toContain('3 legendary actions');
      expect(sentence).toContain('only one at a time');
   });

   it('renders the plain template with no lair clause when the name carries no variant', () => {
      const monster = createMonster([createPoolCarrier(), createRealAction()]);
      const { container } = render(<MonsterLegendaryActions monster={monster} />);
      expect(container.textContent).toContain('Monster can take 3 legendary actions');
      expect(container.textContent).not.toContain('in Lair');
   });

   it('renders the template and suppresses the row for a "General"-named pool carrier', () => {
      const monster = createMonster([
         createPoolCarrier({
            name: 'General',
            description: 'The monster can take 3 legendary actions, choosing from the options below.',
         }),
         createRealAction({ name: 'Attack' }),
      ]);
      render(<MonsterLegendaryActions monster={monster} />);
      expect(
         screen.getByText(/Monster can take 3 legendary actions, only one at a time/)
      ).toBeInTheDocument();
      expect(screen.queryByText(/General/)).not.toBeInTheDocument();
      expect(screen.getByText(/Attack/)).toBeInTheDocument();
   });

   it('finds the pool carrier even when it is not the first item', () => {
      const monster = createMonster([
         createRealAction({ name: 'Multiattack' }),
         createPoolCarrier(),
      ]);
      render(<MonsterLegendaryActions monster={monster} />);
      expect(screen.getByText(/Monster can take 3 legendary actions/)).toBeInTheDocument();
      expect(screen.getByText(/Multiattack/)).toBeInTheDocument();
      expect(screen.queryByText(/Legendary Action Uses/)).not.toBeInTheDocument();
   });

   // LICH regression guard: the lich is the only monster whose first name+uses items are NOT pool
   // carriers — Deathly Teleport and Disrupt Life carry mechanical keys, so no template may render.
   it('renders no pool template when uses-carrying items have mechanical keys (lich shape)', () => {
      const monster = createMonster([
         {
            name: 'Deathly Teleport',
            uses: 1,
            recharge: false,
            damage_dice_primary: '2d10',
            damage_type_primary: 'Necrotic',
            renderDescription: vi.fn(() => ({ __html: 'The lich teleports.' })),
         },
         {
            name: 'Disrupt Life',
            uses: 1,
            recharge: false,
            save_dc: 20,
            save_type: 'Constitution',
            save_effect: 'Failure: 31 (9d6) Necrotic damage.',
            renderDescription: vi.fn(() => ({ __html: 'Constitution Saving Throw.' })),
         },
         {
            name: 'Frightening Gaze',
            save_dc: 20,
            save_type: 'Wisdom',
            renderDescription: vi.fn(() => ({ __html: 'The lich casts Fear.' })),
         },
      ]);
      const { container } = render(<MonsterLegendaryActions monster={monster} />);
      expect(container.textContent).not.toContain('Monster can take');
      expect(screen.getByText(/Deathly Teleport/)).toBeInTheDocument();
      expect(screen.getByText(/Disrupt Life/)).toBeInTheDocument();
      expect(screen.getByText(/Frightening Gaze/)).toBeInTheDocument();
   });

   it('handles legendary action without uses', () => {
      const legendaryAction = createRealAction({ uses: undefined });
      render(<MonsterLegendaryActions monster={createMonster([legendaryAction])} />);
      expect(screen.getByText(/Lash/)).toBeInTheDocument();
      expect(screen.queryByText(/Monster can take/)).not.toBeInTheDocument();
   });

   it('handles multiple legendary actions', () => {
      const legendaryActions = [
         createRealAction({ name: 'Action 1', damage_dice_primary: '1d6' }),
         createRealAction({ name: 'Action 2', damage_dice_primary: '2d6' }),
         createRealAction({ name: 'Action 3' }),
      ];
      render(<MonsterLegendaryActions monster={createMonster(legendaryActions)} />);
      expect(screen.getByText(/Action 1/)).toBeInTheDocument();
      expect(screen.getByText(/Action 2/)).toBeInTheDocument();
      expect(screen.getByText(/Action 3/)).toBeInTheDocument();
      expect(screen.queryByText(/Monster can take/)).not.toBeInTheDocument();
   });

   it('handles legendary action without renderDescription', () => {
      const legendaryAction = createRealAction({ renderDescription: null });
      render(<MonsterLegendaryActions monster={createMonster([legendaryAction])} />);
      expect(screen.getByText(/Lash/)).toBeInTheDocument();
   });

   it('does not treat a 0-uses item as a pool carrier', () => {
      const legendaryAction = createPoolCarrier({ uses: 0 });
      render(<MonsterLegendaryActions monster={createMonster([legendaryAction])} />);
      expect(screen.queryByText(/Monster can take/)).not.toBeInTheDocument();
      expect(screen.getByText(/Legendary Action Uses: 3/)).toBeInTheDocument();
   });
});