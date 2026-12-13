// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Monster2024 from './Monster2024';

vi.mock('../../common/MonsterCard', () => ({
    default: vi.fn(({ monster, cardType, expand, onExpand, onBookmarkChange }) => (
        <div data-testid="monster-card">
            <span data-testid="card-type">{cardType}</span>
            <span data-testid="card-expand">{String(expand)}</span>
            <span data-testid="card-name">{monster?.name}</span>
            <span data-testid="card-normalized">{String(monster?.normalized)}</span>
            <button data-testid="expand-btn" onClick={onExpand}>expand</button>
            <button data-testid="bookmark-btn" onClick={() => onBookmarkChange(true)}>bookmark</button>
        </div>
    )),
}));

vi.mock('../../adapters/monsterAdapters', () => ({
    normalizeMonster2024: vi.fn((monster) => ({
        ...monster,
        normalized: true,
    })),
}));

import { normalizeMonster2024 } from '../../adapters/monsterAdapters';

describe('Monster2024', () => {
    const createMonster = (overrides = {}) => ({
        index: 'goblin',
        name: 'Goblin',
        type: 'Humanoid',
        size: 'Small',
        ...overrides,
    });

    const mockOnExpand = vi.fn();
    const mockOnBookmarkChange = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it.each([
        ['null', null],
        ['undefined', undefined],
    ])('renders nothing when monster is %s', (_label, monster) => {
        const { container } = render(<Monster2024 monster={monster} />);
        expect(container.firstChild).toBeNull();
    });

    it('normalizes the raw monster data before passing it to MonsterCard', () => {
        const monster = createMonster();
        render(<Monster2024 monster={monster} />);
        expect(normalizeMonster2024).toHaveBeenCalledWith(monster);
        expect(screen.getByTestId('card-name')).toHaveTextContent('Goblin');
        expect(screen.getByTestId('card-normalized')).toHaveTextContent('true');
    });

    it('defaults cardType to "outer"', () => {
        render(<Monster2024 monster={createMonster()} />);
        expect(screen.getByTestId('card-type')).toHaveTextContent('outer');
    });

    it('forwards cardType, expand, and callbacks to MonsterCard', () => {
        render(
            <Monster2024
                monster={createMonster()}
                cardType="inner"
                expand={true}
                onExpand={mockOnExpand}
                onBookmarkChange={mockOnBookmarkChange}
            />
        );
        expect(screen.getByTestId('card-type')).toHaveTextContent('inner');
        expect(screen.getByTestId('card-expand')).toHaveTextContent('true');
        fireEvent.click(screen.getByTestId('expand-btn'));
        expect(mockOnExpand).toHaveBeenCalledTimes(1);
        fireEvent.click(screen.getByTestId('bookmark-btn'));
        expect(mockOnBookmarkChange).toHaveBeenCalledWith(true);
    });
});