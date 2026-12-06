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
    fireEvent.change(selects[1], { target: { value: 'elf' } });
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
  // The race options used to be eight hardcoded <option> elements, so any race added to
  // names.json was silently unreachable from this dropdown.
  const NAMES = [
    { index: 'elf', name: 'Elf', type: 'race' },
    { index: 'goblin', name: 'Goblin', type: 'race' },
    { index: 'tavern', name: 'Tavern', type: 'building' },
  ];

  // The `<option disabled>Select</option>` placeholder has no value attribute, so its value
  // defaults to its text. Filter on `disabled` rather than on truthiness.
  const indexValues = () => [...document.querySelector('select[name="index"]').options]
    .filter((option) => !option.disabled).map((option) => option.value);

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
    expect(raceOptions(NAMES)).toEqual(['elf', 'goblin']);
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
        names={NAMES}
      />
    );
    expect(indexValues()).toEqual(['tavern']);
  });

  it('renders no race options when names have not loaded', () => {
    const values = raceOptions([]);
    expect(values).toEqual([]);
  });

  it('renders nothing when no type is chosen', () => {
    render(
      <NameFilterForm
        filter={{ type: 'Select', index: 'Select', used: 'All' }}
        setFilter={() => {}}
        filterChanged={() => {}}
        names={NAMES}
      />
    );
    expect(indexValues()).toEqual([]);
  });
});
