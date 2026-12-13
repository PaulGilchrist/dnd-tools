// @maintained-by-ai 2026-12-12
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Monster2024List from './Monster2024List';

vi.mock('../../common/MonsterCard', () => ({
    default: vi.fn(({ monster, expand, onExpand }) => (
        // id mirrors the real MonsterCard card contract: the card element
        // carries id={index} (the list wrapper must not duplicate it)
        <div data-testid="monster-card" id={monster?.index} data-index={monster?.index}>
            <span data-testid="card-expand">{String(expand)}</span>
            <span data-testid="card-normalized">{String(Boolean(monster?.normalized))}</span>
            <span data-testid="card-name">{monster?.name}</span>
            <button data-testid="card-toggle" onClick={() => onExpand(true)}>expand</button>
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

describe('Monster2024List', () => {
    const createMonsters = () => [
        { index: 'goblin', name: 'Goblin', type: 'Humanoid' },
        { index: 'orc', name: 'Orc', type: 'Humanoid' },
    ];

    const mockExpandCard = vi.fn();
    const mockHandleBookmarkChange = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders a card per monster with its name', () => {
        render(
            <Monster2024List
                monsters={createMonsters()}
                shownCard=""
                expandCard={mockExpandCard}
                handleBookmarkChange={mockHandleBookmarkChange}
            />
        );
        expect(screen.getAllByTestId('monster-card')).toHaveLength(2);
        expect(screen.getAllByTestId('card-name')[0]).toHaveTextContent('Goblin');
        expect(screen.getAllByTestId('card-name')[1]).toHaveTextContent('Orc');
    });

    it('normalizes each monster with normalizeMonster2024 before passing it to the card', () => {
        const monsters = createMonsters();
        render(
            <Monster2024List
                monsters={monsters}
                shownCard=""
                expandCard={mockExpandCard}
                handleBookmarkChange={mockHandleBookmarkChange}
            />
        );
        expect(normalizeMonster2024).toHaveBeenCalledTimes(2);
        expect(normalizeMonster2024).toHaveBeenCalledWith(monsters[0]);
        expect(normalizeMonster2024).toHaveBeenCalledWith(monsters[1]);
        // The card must receive the normalized output, not the raw input
        screen
            .getAllByTestId('card-normalized')
            .forEach((n) => expect(n).toHaveTextContent('true'));
    });

    it('marks only the card matching shownCard as expanded', () => {
        render(
            <Monster2024List
                monsters={createMonsters()}
                shownCard="goblin"
                expandCard={mockExpandCard}
                handleBookmarkChange={mockHandleBookmarkChange}
            />
        );
        const expands = screen.getAllByTestId('card-expand');
        expect(expands[0]).toHaveTextContent('true');
        expect(expands[1]).toHaveTextContent('false');
    });

    it('wires card expansion to expandCard with the monster index', () => {
        render(
            <Monster2024List
                monsters={createMonsters()}
                shownCard=""
                expandCard={mockExpandCard}
                handleBookmarkChange={mockHandleBookmarkChange}
            />
        );
        const [goblinToggle, orcToggle] = screen.getAllByTestId('card-toggle');
        fireEvent.click(goblinToggle);
        fireEvent.click(orcToggle);
        expect(mockExpandCard).toHaveBeenCalledWith('goblin', true);
        expect(mockExpandCard).toHaveBeenCalledWith('orc', true);
    });

    it('renders no cards when no monsters are provided', () => {
        render(
            <Monster2024List
                monsters={[]}
                shownCard=""
                expandCard={mockExpandCard}
                handleBookmarkChange={mockHandleBookmarkChange}
            />
        );
        expect(screen.queryAllByTestId('monster-card')).toHaveLength(0);
    });

    it('renders each monster index exactly once as a DOM id (card carries it; wrapper must not duplicate)', () => {
        render(
            <Monster2024List
                monsters={createMonsters()}
                shownCard=""
                expandCard={mockExpandCard}
                handleBookmarkChange={mockHandleBookmarkChange}
            />
        );
        // Regression lock: the wrapper and the inner card used to share
        // id=<index> (duplicate nested DOM ids — invalid HTML). Only the
        // card carries the id now, so each index must appear exactly once.
        expect(document.querySelectorAll('#goblin')).toHaveLength(1);
        expect(document.querySelectorAll('#orc')).toHaveLength(1);
    });
});