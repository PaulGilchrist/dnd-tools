// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import Spell from './Spell';

vi.mock('../common/SpellCard', () => ({
  default: vi.fn(({ spell, expand, onExpand, onKnownChange, onPreparedChange }) => (
    <div data-testid="spell-card">
      <span data-testid="spell-name">{spell?.name}</span>
      <span data-testid="spell-normalized">{String(spell?.normalized)}</span>
      <span data-testid="expand-prop">{String(expand)}</span>
      <button onClick={() => onExpand(spell)}>expand</button>
      <button onClick={() => onKnownChange(spell)}>known</button>
      <button onClick={() => onPreparedChange(spell)}>prepared</button>
    </div>
  )),
}));

vi.mock('../adapters/spellAdapters', () => ({
  normalizeSpell5e: vi.fn((spell) => ({ ...spell, normalized: true })),
}));

describe('Spell', () => {
  const mockSpell = {
    index: 'fireball',
    name: 'Fireball',
    level: 3,
    school: 'Evocation',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders nothing when no spell is provided', () => {
    const { container } = render(<Spell spell={null} />);
    expect(container.firstChild).toBeNull();
    expect(screen.queryByTestId('spell-card')).not.toBeInTheDocument();
  });

  it('normalizes the spell and passes the result to SpellCard', () => {
    render(<Spell spell={mockSpell} />);
    expect(screen.getByTestId('spell-name')).toHaveTextContent('Fireball');
    expect(screen.getByTestId('spell-normalized')).toHaveTextContent('true');
  });

  it('forwards expand state and callback props to SpellCard', () => {
    const onExpand = vi.fn();
    const onKnownChange = vi.fn();
    const onPreparedChange = vi.fn();
    render(
      <Spell
        spell={mockSpell}
        expand={true}
        onExpand={onExpand}
        onKnownChange={onKnownChange}
        onPreparedChange={onPreparedChange}
      />
    );

    expect(screen.getByTestId('expand-prop')).toHaveTextContent('true');

    screen.getByText('expand').click();
    expect(onExpand).toHaveBeenCalledWith(expect.objectContaining({ name: 'Fireball' }));

    screen.getByText('known').click();
    expect(onKnownChange).toHaveBeenCalledWith(expect.objectContaining({ name: 'Fireball' }));

    screen.getByText('prepared').click();
    expect(onPreparedChange).toHaveBeenCalledWith(expect.objectContaining({ name: 'Fireball' }));
  });
});
