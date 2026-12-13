// @maintained-by-ai 2026-12-12
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Subraces from './Subraces';

describe('Subraces', () => {
  // Full 5e subrace payload — exercises every optional field Subraces.jsx renders,
  // including the SubraceTrait branches (array description join, proficiencies,
  // trait_specific spell_options).
  const fullSubrace = {
    index: 'hill-dwarf',
    name: 'Hill Dwarf',
    description: 'The hill dwarf is...',
    ability_bonuses: [{ ability_score: 'WIS', bonus: 1 }],
    hit_point_bonus_per_level: 1,
    speed: 25,
    damage_resistance: 'Poison',
    starting_proficiencies: ['Battleaxe', 'Handaxe'],
    racial_traits: [
      {
        index: 'dwarven-toughness',
        name: 'Dwarven Toughness',
        description: ['Your hit point', 'maximum increases.'],
        proficiencies: [],
      },
      {
        name: 'Dwarven Combat Training',
        description: 'You have proficiency with the battleaxe and handaxe.',
        proficiencies: ['Light Hammer'],
      },
      {
        name: 'Dwarven Cantrips',
        description: 'You know one cantrip.',
        trait_specific: { spell_options: { from: ['Fire Bolt'] } },
      },
    ],
    language_options: { from: ['Common', 'Dwarvish'] },
  };

  it('returns null when subraces is missing or empty', () => {
    const { container, rerender } = render(<Subraces subraces={null} />);
    expect(container.firstChild).toBeNull();
    rerender(<Subraces subraces={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders the full subrace payload — bonuses, hp-per-level, speed, resistance, proficiencies, traits, languages', () => {
    render(<Subraces subraces={[fullSubrace]} />);

    expect(screen.getByText('Hill Dwarf')).toBeInTheDocument();
    expect(screen.getByText('The hill dwarf is...')).toBeInTheDocument();

    expect(screen.getByText(/Ability Bonuses:/)).toBeInTheDocument();
    expect(screen.getByText(/WIS \+1/)).toBeInTheDocument();

    expect(screen.getByText(/Hit Points per Level:/)).toBeInTheDocument();
    expect(screen.getByText('+1')).toBeInTheDocument();

    expect(screen.getByText(/Speed:/)).toBeInTheDocument();
    expect(screen.getByText(/25 feet/)).toBeInTheDocument();

    expect(screen.getByText(/Damage Resistance:/)).toBeInTheDocument();
    expect(screen.getByText('Poison')).toBeInTheDocument();

    expect(screen.getByText(/Starting Proficiencies:/)).toBeInTheDocument();
    expect(screen.getByText(/Battleaxe, Handaxe/)).toBeInTheDocument();

    expect(screen.getByText(/Racial Traits:/)).toBeInTheDocument();
    expect(screen.getByText('Dwarven Toughness')).toBeInTheDocument();
    // Array description is joined into one line.
    expect(screen.getByText('Your hit point maximum increases.')).toBeInTheDocument();
    // Trait-level proficiencies render; an empty array renders no label.
    expect(screen.getByText('Dwarven Combat Training')).toBeInTheDocument();
    expect(screen.getByText(/Light Hammer/)).toBeInTheDocument();
    expect(screen.queryAllByText(/^Proficiencies:/)).toHaveLength(1);
    // trait_specific spell_options surfaces via ChoiceInfo.
    expect(screen.getByText(/Cantrips:/)).toBeInTheDocument();
    expect(screen.getByText(/Fire Bolt/)).toBeInTheDocument();

    expect(screen.getByText(/Language Options:/)).toBeInTheDocument();
    expect(screen.getByText(/Common/)).toBeInTheDocument();
  });

  it('suppresses every optional section when the fields are absent or zero', () => {
    render(
      <Subraces subraces={[{
        index: 'mountain-dwarf',
        name: 'Mountain Dwarf',
        hit_point_bonus_per_level: 0, // zero is explicitly suppressed
        racial_traits: [{ name: 'Dwarven Combat Training', proficiencies: [] }],
      }]} />
    );

    expect(screen.getByText('Mountain Dwarf')).toBeInTheDocument();
    expect(screen.queryByText(/Ability Bonuses:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Hit Points per Level:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Speed:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Damage Resistance:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Starting Proficiencies:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Language Options:/)).not.toBeInTheDocument();
    // An empty proficiencies array must not render a bare "Proficiencies:" label.
    expect(screen.queryByText(/^Proficiencies:/)).not.toBeInTheDocument();
  });

  // Component-level deep-link contract: each .subrace-card carries the subrace's
  // own key (index, else slugified name) so ?index=hill-dwarf addresses it
  // directly. The integration-level locks (id uniqueness in the routed document,
  // name-slug resolution through the deep-link lane) live in
  // Races.subraceDeepLink.test.jsx; getSubraceKey itself is unit-tested in
  // raceUtils.test.js — this test pins that Subraces.jsx APPLIES the key.
  it('ids each card from the subrace key — index first, name-slug fallback', () => {
    const { container } = render(
      <Subraces subraces={[
        fullSubrace,
        { name: 'Black Dragonborn', description: 'Born of dragons.' }, // no index
      ]} />
    );

    const cards = container.querySelectorAll('.subrace-card');
    expect(Array.from(cards, (card) => card.id)).toEqual(['hill-dwarf', 'black-dragonborn']);
    expect(document.querySelectorAll('#hill-dwarf')).toHaveLength(1);
  });
});
