import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import NameFilterForm from './NameFilterForm';

describe('NameFilterForm', () => {
  const mockFilter = { type: 'Select', index: 'Select', sex: 'Select', used: 'All' };
  const mockSetFilter = vi.fn();
  const mockFilterChanged = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders type select', () => {
    render(<NameFilterForm filter={mockFilter} setFilter={mockSetFilter} filterChanged={mockFilterChanged} />);
    expect(screen.getByText('Type')).toBeInTheDocument();
    expect(screen.getAllByRole('combobox').length).toBeGreaterThan(0);
  });

  it('renders used select', () => {
    render(<NameFilterForm filter={mockFilter} setFilter={mockSetFilter} filterChanged={mockFilterChanged} />);
    expect(screen.getAllByText('Used').length).toBeGreaterThan(0);
  });

  it('calls setFilter on type change', () => {
    render(<NameFilterForm filter={mockFilter} setFilter={mockSetFilter} filterChanged={mockFilterChanged} />);
    const selects = screen.getAllByRole('combobox');
    fireEvent.change(selects[0], { target: { value: 'race' } });
    expect(mockSetFilter).toHaveBeenCalled();
  });

  it('calls filterChanged on index change when type is race', () => {
    const filterWithType = { type: 'race', index: 'Select', sex: 'Select', used: 'All' };
    render(<NameFilterForm filter={filterWithType} setFilter={mockSetFilter} filterChanged={mockFilterChanged} />);
    const selects = screen.getAllByRole('combobox');
    fireEvent.change(selects[1], { target: { value: 'Elf' } });
    expect(mockFilterChanged).toHaveBeenCalled();
  });

  it('shows sex select only for race type', () => {
    const { unmount } = render(<NameFilterForm filter={mockFilter} setFilter={mockSetFilter} filterChanged={mockFilterChanged} />);
    expect(screen.queryByText('Sex')).not.toBeInTheDocument();
    unmount();

    const filterWithRace = { type: 'race', index: 'Select', sex: 'Select', used: 'All' };
    render(<NameFilterForm filter={filterWithRace} setFilter={mockSetFilter} filterChanged={mockFilterChanged} />);
    expect(screen.getByText('Sex')).toBeInTheDocument();
  });

  it('renders all type options', () => {
    render(<NameFilterForm filter={mockFilter} setFilter={mockSetFilter} filterChanged={mockFilterChanged} />);
    expect(screen.getByText('Building')).toBeInTheDocument();
    expect(screen.getByText('Race')).toBeInTheDocument();
  });

  it('renders all used options', () => {
    render(<NameFilterForm filter={mockFilter} setFilter={mockSetFilter} filterChanged={mockFilterChanged} />);
    expect(screen.getByRole('option', { name: 'All' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Available' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Used' })).toBeInTheDocument();
  });
});

describe('NameFilterForm — race list comes from the data', () => {
  // The race options used to be eight hardcoded <option> elements, so any race added to the name
  // bank was silently unreachable from this dropdown. npc-names.json is keyed by race NAME, so the
  // key is both the option value and its label — there is no separate slug any more.
  const NAMES = {
    Elf: { male: ['Aelar'], female: ['Bree'] },
    Goblin: { male: ['Blik'], female: ['Azha'] },
  };
  const BUILDINGS = {
    tavern: { first: ['The Silver'], second: ['Eel'] },
  };

  // The `<option disabled>Select</option>` placeholder has no value attribute, so its value
  // defaults to its text. Filter on `disabled` rather than on truthiness.
  const indexValues = () => [...document.querySelector('select[name="index"]').options]
    .filter((option) => !option.disabled).map((option) => option.value);

  const indexLabels = () => [...document.querySelector('select[name="index"]').options]
    .filter((option) => !option.disabled).map((option) => option.textContent);

  const raceOptions = (names) => {
    render(
      <NameFilterForm
        filter={{ type: 'race', index: 'Select', sex: 'Select', used: 'All' }}
        setFilter={() => {}}
        filterChanged={() => {}}
        names={names}
      />
    );
    return indexValues();
  };

  it('lists every race in the data', () => {
    expect(raceOptions(NAMES)).toEqual(['Elf', 'Goblin']);
  });

  it('sorts the race options rather than relying on file order', () => {
    render(
      <NameFilterForm
        filter={{ type: 'race', index: 'Select', sex: 'Select', used: 'All' }}
        setFilter={() => {}}
        filterChanged={() => {}}
        names={{ Goblin: {}, Elf: {}, Human: {} }}
      />
    );
    expect(indexValues()).toEqual(['Elf', 'Goblin', 'Human']);
  });

  it('does not list buildings under the race type', () => {
    expect(raceOptions(NAMES)).not.toContain('tavern');
  });

  it('lists buildings under the building type', () => {
    render(
      <NameFilterForm
        filter={{ type: 'building', index: 'Select', used: 'All' }}
        setFilter={() => {}}
        filterChanged={() => {}}
        buildings={BUILDINGS}
      />
    );
    expect(indexValues()).toEqual(['tavern']);
  });

  it('capitalises the building label while keeping the raw key as its value', () => {
    render(
      <NameFilterForm
        filter={{ type: 'building', index: 'Select', used: 'All' }}
        setFilter={() => {}}
        filterChanged={() => {}}
        buildings={BUILDINGS}
      />
    );
    expect(indexValues()).toEqual(['tavern']);
    expect(indexLabels()).toEqual(['Tavern']);
  });

  it('renders race keys verbatim, hyphens and all', () => {
    render(
      <NameFilterForm
        filter={{ type: 'race', index: 'Select', sex: 'Select', used: 'All' }}
        setFilter={() => {}}
        filterChanged={() => {}}
        names={{ 'Half-Elf': {}, 'Human-Celtic': {} }}
      />
    );
    expect(indexValues()).toEqual(['Half-Elf', 'Human-Celtic']);
    expect(indexLabels()).toEqual(['Half-Elf', 'Human-Celtic']);
  });

  it('renders no race options when the name bank has not loaded', () => {
    expect(raceOptions({})).toEqual([]);
  });

  it('renders no building options when the building bank has not loaded', () => {
    render(
      <NameFilterForm
        filter={{ type: 'building', index: 'Select', used: 'All' }}
        setFilter={() => {}}
        filterChanged={() => {}}
      />
    );
    expect(indexValues()).toEqual([]);
  });

  it('renders nothing when no type is chosen', () => {
    render(
      <NameFilterForm
        filter={{ type: 'Select', index: 'Select', used: 'All' }}
        setFilter={() => {}}
        filterChanged={() => {}}
        names={NAMES}
        buildings={BUILDINGS}
      />
    );
    expect(indexValues()).toEqual([]);
  });
});
