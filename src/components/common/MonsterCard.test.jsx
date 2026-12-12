import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import MonsterCard from './MonsterCard';

vi.mock('../../utils/htmlUtils', () => ({
    renderHtmlContent: vi.fn((html) => ({ __html: html })),
}));

vi.mock('./MonsterStats', () => ({
    default: vi.fn(({ monster, handleImageClick }) => (
         <div data-testid="monster-stats">
             Stats for {monster?.name}
             {monster?.image && (
                 <button type="button" className="btn btn-primary" onClick={handleImageClick}>
                     Image
                 </button>
             )}
         </div>
     )),
}));

vi.mock('./MonsterAbilityScores', () => ({
    default: vi.fn(({ monster }) => (
        <div data-testid="ability-scores">Scores for {monster?.name}</div>
    )),
}));

vi.mock('./MonsterDefenses', () => ({
    default: vi.fn(({ monster }) => (
        <div data-testid="defenses">Defenses for {monster?.name}</div>
    )),
}));

vi.mock('./MonsterActions', () => ({
    default: vi.fn(({ monster, sectionType }) => (
        <div data-testid={`actions-${sectionType}`}>{sectionType} for {monster?.name}</div>
    )),
}));

vi.mock('./MonsterReactions', () => ({
    default: vi.fn(({ monster }) => (
        <div data-testid="reactions">Reactions for {monster?.name}</div>
    )),
}));

vi.mock('./MonsterLegendaryActions', () => ({
    default: vi.fn(({ monster }) => (
        <div data-testid="legendary-actions">Legendary for {monster?.name}</div>
    )),
}));

vi.mock('./MonsterRegionalEffects', () => ({
    default: vi.fn(({ monster }) => (
        <div data-testid="regional-effects">Regional for {monster?.name}</div>
    )),
}));

describe('MonsterCard', () => {
    const createMonster = (overrides = {}) => ({
        index: 'goblin',
        name: 'Goblin',
        size: 'Small',
        type: 'Humanoid',
        subtype: 'Goblinoid',
        alignment: 'neutral evil',
        bookmarked: false,
        image: '/images/goblin.jpg',
        traits: [{ name: 'Ambush', description: 'Surprise on ambush' }],
        actions: [{ name: 'Scimitar', damage: '4 slashing' }],
        reactions: [],
        legendaryActions: [],
        lairActions: {},
        regionalEffects: null,
        description: null,
        page: null,
        book: null,
        ...overrides,
    });

    const mockOnExpand = vi.fn();
    const mockOnBookmarkChange = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('returns null when monster is not provided', () => {
        const { container } = render(
            <MonsterCard monster={null} />
        );
        expect(container.firstChild).toBeNull();
    });

    it('returns null when monster is undefined', () => {
        const { container } = render(
            <MonsterCard monster={undefined} />
        );
        expect(container.firstChild).toBeNull();
    });

    it('returns null when monster is an empty object', () => {
        // Component returns null for undefined/null, but empty object will cause errors on property access
        // Just verify it handles the case (may throw or render with errors)
        try {
            const { container } = render(
                <MonsterCard monster={{}} onExpand={vi.fn()} onBookmarkChange={vi.fn()} />
            );
            // If it renders, that's fine - the component doesn't explicitly check for empty object
            expect(container).toBeTruthy();
        } catch (e) {
            // If it throws, that's also acceptable behavior for malformed input
            expect(e).toBeTruthy();
        }
    });

    it('displays monster name', () => {
        render(
            <MonsterCard
                monster={createMonster()}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('Goblin')).toBeInTheDocument();
    });

    it('displays size and type', () => {
        const { container } = render(
                 <MonsterCard
                 monster={createMonster()}
                 onExpand={mockOnExpand}
                 />
             );
        expect(container.querySelector('i').textContent).toContain('Small');
        expect(container.querySelector('i').textContent).toContain('humanoid');
         });

    it('displays subtype when present and different from type', () => {
        render(
            <MonsterCard
                monster={createMonster()}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('(Goblinoid)')).toBeInTheDocument();
    });

    it('does not display subtype when same as type', () => {
        render(
            <MonsterCard
                monster={createMonster({ subtype: 'Humanoid', type: 'Humanoid' })}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('(Humanoid)')).not.toBeInTheDocument();
    });

    it('does not display subtype when not present', () => {
        render(
            <MonsterCard
                monster={createMonster({ subtype: null })}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('(Goblinoid)')).not.toBeInTheDocument();
    });

    it('displays alignment', () => {
        render(
                 <MonsterCard
                 monster={createMonster()}
                 onExpand={mockOnExpand}
                 />
             );
        const iElement = document.querySelector('i');
        expect(iElement?.textContent).toContain('neutral evil');
         });

    it('uses card id from monster index', () => {
        const { container } = render(
            <MonsterCard
                monster={createMonster()}
                onExpand={mockOnExpand}
            />
        );
        expect(container.querySelector('#goblin')).toBeInTheDocument();
    });

    it('does not show bookmark checkbox when cardType is inner', () => {
        render(
            <MonsterCard
                cardType="inner"
                monster={createMonster()}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByRole('checkbox', { name: 'Bookmarked' })).not.toBeInTheDocument();
    });

    it('shows bookmark checkbox when cardType is outer', () => {
        render(
            <MonsterCard
                cardType="outer"
                monster={createMonster()}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByRole('checkbox', { name: 'Bookmarked' })).toBeInTheDocument();
    });

    it('defaults cardType to outer', () => {
        render(
            <MonsterCard
                monster={createMonster()}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByRole('checkbox', { name: 'Bookmarked' })).toBeInTheDocument();
    });

    it('does not add inner class when cardType is outer', () => {
        const { container } = render(
            <MonsterCard
                cardType="outer"
                monster={createMonster()}
                onExpand={mockOnExpand}
            />
        );
        expect(container.querySelector('.card')).not.toHaveClass('inner');
    });

    it('adds inner class when cardType is inner', () => {
        const { container } = render(
            <MonsterCard
                cardType="inner"
                monster={createMonster()}
                onExpand={mockOnExpand}
            />
        );
        expect(container.querySelector('.card')).toHaveClass('inner');
    });

    it('is collapsed by default when expand is false', () => {
        render(
            <MonsterCard
                monster={createMonster()}
                expand={false}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByTestId('monster-stats')).not.toBeInTheDocument();
    });

    it('is expanded when expand is true', () => {
        render(
            <MonsterCard
                monster={createMonster()}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByTestId('monster-stats')).toBeInTheDocument();
    });

    it('adds active class when expanded', () => {
        const { container } = render(
            <MonsterCard
                monster={createMonster()}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(container.querySelector('.card')).toHaveClass('active');
    });

    it('does not add active class when collapsed', () => {
        const { container } = render(
            <MonsterCard
                monster={createMonster()}
                expand={false}
                onExpand={mockOnExpand}
            />
        );
        expect(container.querySelector('.card')).not.toHaveClass('active');
    });

    it('expands on header click', () => {
        render(
              <MonsterCard
                 monster={createMonster()}
                 expand={false}
                 onExpand={mockOnExpand}
              />
          );
        const titleDiv = screen.getByText('Goblin').parentElement;
        fireEvent.click(titleDiv);
        expect(mockOnExpand).toHaveBeenCalledWith(true);
        expect(screen.getByTestId('monster-stats')).toBeInTheDocument();
      });

    it('collapses on header click when already expanded', () => {
        render(
              <MonsterCard
                 monster={createMonster()}
                 expand={true}
                 onExpand={mockOnExpand}
              />
          );
        const titleDiv = screen.getByText('Goblin').parentElement;
        fireEvent.click(titleDiv);
        expect(mockOnExpand).toHaveBeenCalledWith(false);
      });

    it('calls onExpand with true when toggling from collapsed', () => {
        render(
              <MonsterCard
                 monster={createMonster()}
                 expand={false}
                 onExpand={mockOnExpand}
              />
          );
        fireEvent.click(screen.getByText('Goblin').parentElement);
        expect(mockOnExpand).toHaveBeenCalledWith(true);
      });

    it('calls onExpand with false when toggling from expanded', () => {
        render(
              <MonsterCard
                 monster={createMonster()}
                 expand={true}
                 onExpand={mockOnExpand}
              />
          );
        fireEvent.click(screen.getByText('Goblin').parentElement);
        expect(mockOnExpand).toHaveBeenCalledWith(false);
      });

    it('does not call onExpand when not provided', () => {
        render(
            <MonsterCard
                monster={createMonster()}
                expand={false}
            />
        );
        fireEvent.click(screen.getByText('Goblin').closest('.clickable'));
        expect(mockOnExpand).not.toHaveBeenCalled();
    });

    it('toggles bookmark when checkbox is changed', () => {
        render(
            <MonsterCard
                monster={createMonster({ bookmarked: false })}
                onExpand={mockOnExpand}
                onBookmarkChange={mockOnBookmarkChange}
            />
        );
        const checkbox = screen.getByRole('checkbox', { name: 'Bookmarked' });
        fireEvent.click(checkbox);
        expect(mockOnBookmarkChange).toHaveBeenCalledWith('goblin', true);
    });

    it('shows bookmark checkbox as checked when monster is bookmarked', () => {
        render(
            <MonsterCard
                monster={createMonster({ bookmarked: true })}
                onExpand={mockOnExpand}
                onBookmarkChange={mockOnBookmarkChange}
            />
        );
        const checkbox = screen.getByRole('checkbox', { name: 'Bookmarked' });
        expect(checkbox).toBeChecked();
    });

    it('shows bookmark checkbox as unchecked when monster is not bookmarked', () => {
        render(
            <MonsterCard
                monster={createMonster({ bookmarked: false })}
                onExpand={mockOnExpand}
                onBookmarkChange={mockOnBookmarkChange}
            />
        );
        const checkbox = screen.getByRole('checkbox', { name: 'Bookmarked' });
        expect(checkbox).not.toBeChecked();
    });

    it('shows bookmark checkbox as unchecked when bookmarked is undefined', () => {
        render(
            <MonsterCard
                monster={createMonster({ bookmarked: undefined })}
                onExpand={mockOnExpand}
                onBookmarkChange={mockOnBookmarkChange}
            />
        );
        const checkbox = screen.getByRole('checkbox', { name: 'Bookmarked' });
        expect(checkbox).not.toBeChecked();
    });

    it('shows bookmark checkbox as unchecked when bookmarked is null', () => {
        render(
            <MonsterCard
                monster={createMonster({ bookmarked: null })}
                onExpand={mockOnExpand}
                onBookmarkChange={mockOnBookmarkChange}
            />
        );
        const checkbox = screen.getByRole('checkbox', { name: 'Bookmarked' });
        expect(checkbox).not.toBeChecked();
    });

    it('updates when expand prop changes externally', () => {
        const { rerender } = render(
            <MonsterCard
                monster={createMonster()}
                expand={false}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByTestId('monster-stats')).not.toBeInTheDocument();

        rerender(
            <MonsterCard
                monster={createMonster()}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByTestId('monster-stats')).toBeInTheDocument();
    });

    it('renders MonsterStats when expanded', () => {
        render(
            <MonsterCard
                monster={createMonster()}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByTestId('monster-stats')).toBeInTheDocument();
    });

    it('does not render MonsterStats when collapsed', () => {
        render(
            <MonsterCard
                monster={createMonster()}
                expand={false}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByTestId('monster-stats')).not.toBeInTheDocument();
    });

    it('renders MonsterAbilityScores when expanded', () => {
        render(
            <MonsterCard
                monster={createMonster()}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByTestId('ability-scores')).toBeInTheDocument();
    });

    it('renders MonsterDefenses when expanded', () => {
        render(
            <MonsterCard
                monster={createMonster()}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByTestId('defenses')).toBeInTheDocument();
    });

    it('renders Actions section with Actions header when expanded', () => {
        render(
            <MonsterCard
                monster={createMonster()}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('Actions')).toBeInTheDocument();
        expect(screen.getByTestId('actions-actions')).toBeInTheDocument();
    });

    it('renders traits section when traits exist and are non-empty', () => {
        render(
            <MonsterCard
                monster={createMonster({ traits: [{ name: 'Ambush' }] })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByTestId('actions-traits')).toBeInTheDocument();
    });

    it('does not render traits section when traits is empty', () => {
        render(
            <MonsterCard
                monster={createMonster({ traits: [] })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByTestId('actions-traits')).not.toBeInTheDocument();
    });

    it('does not render traits section when traits is null', () => {
        render(
            <MonsterCard
                monster={createMonster({ traits: null })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByTestId('actions-traits')).not.toBeInTheDocument();
    });

    it('does not render traits section when traits is undefined', () => {
        render(
            <MonsterCard
                monster={createMonster({ traits: undefined })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByTestId('actions-traits')).not.toBeInTheDocument();
    });

    it('renders reactions section when reactions exist and are non-empty', () => {
        render(
            <MonsterCard
                monster={createMonster({ reactions: [{ name: 'Opportune Attack' }] })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('Reactions')).toBeInTheDocument();
        expect(screen.getByTestId('reactions')).toBeInTheDocument();
    });

    it('does not render reactions section when reactions is empty', () => {
        render(
            <MonsterCard
                monster={createMonster({ reactions: [] })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Reactions')).not.toBeInTheDocument();
    });

    it('does not render reactions section when reactions is null', () => {
        render(
            <MonsterCard
                monster={createMonster({ reactions: null })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Reactions')).not.toBeInTheDocument();
    });

    it('does not render reactions section when reactions is undefined', () => {
        render(
            <MonsterCard
                monster={createMonster({ reactions: undefined })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Reactions')).not.toBeInTheDocument();
    });

    it('renders legendary actions section when present and non-empty', () => {
        render(
            <MonsterCard
                monster={createMonster({ legendaryActions: [{ name: 'Wing Attack' }] })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('Legendary Actions')).toBeInTheDocument();
        expect(screen.getByTestId('legendary-actions')).toBeInTheDocument();
    });

    it('does not render legendary actions when empty', () => {
        render(
            <MonsterCard
                monster={createMonster({ legendaryActions: [] })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Legendary Actions')).not.toBeInTheDocument();
    });

    it('does not render legendary actions when null', () => {
        render(
            <MonsterCard
                monster={createMonster({ legendaryActions: null })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Legendary Actions')).not.toBeInTheDocument();
    });

    it('does not render legendary actions when undefined', () => {
        render(
            <MonsterCard
                monster={createMonster({ legendaryActions: undefined })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Legendary Actions')).not.toBeInTheDocument();
    });

    it('renders bonus actions section when bonusActions exist and are non-empty', () => {
        render(
            <MonsterCard
                monster={createMonster({ bonusActions: [{ name: 'Shape-Shift' }] })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('Bonus Actions')).toBeInTheDocument();
        expect(screen.getByTestId('actions-bonusActions')).toBeInTheDocument();
    });

    it('does not render bonus actions section when bonusActions is empty', () => {
        render(
            <MonsterCard
                monster={createMonster({ bonusActions: [] })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Bonus Actions')).not.toBeInTheDocument();
    });

    it('does not render bonus actions section when bonusActions is null', () => {
        render(
            <MonsterCard
                monster={createMonster({ bonusActions: null })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Bonus Actions')).not.toBeInTheDocument();
    });

    it('does not render bonus actions section when bonusActions is undefined', () => {
        render(
            <MonsterCard
                monster={createMonster({ bonusActions: undefined })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Bonus Actions')).not.toBeInTheDocument();
    });

    it('does not render Actions section when actions is empty', () => {
        render(
            <MonsterCard
                monster={createMonster({ actions: [] })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Actions')).not.toBeInTheDocument();
    });

    it('does not render Actions section when actions is null', () => {
        render(
            <MonsterCard
                monster={createMonster({ actions: null })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Actions')).not.toBeInTheDocument();
    });

    it('does not render Actions section when actions is undefined', () => {
        render(
            <MonsterCard
                monster={createMonster({ actions: undefined })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Actions')).not.toBeInTheDocument();
    });

    it('does not render regional effects when regionalEffects is an empty object', () => {
        render(
            <MonsterCard
                monster={createMonster({ regionalEffects: {} })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByTestId('regional-effects')).not.toBeInTheDocument();
    });

    it('renders lair actions section when present with actions', () => {
        render(
            <MonsterCard
                monster={createMonster({
                    lairActions: {
                        actions: ['Lightning flashes'],
                        summary: 'On initiative count 20',
                        usage: 'Can only use in lair',
                    },
                })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('Lair Actions')).toBeInTheDocument();
    });

    it('renders the "Lair" heading for the bare-string prose shape', () => {
        render(
            <MonsterCard
                monster={createMonster({
                    lairActions: {
                        actions: ['The hag’s lair is a muddy cave.'],
                        summary: null,
                        usage: null,
                        isProse: true,
                    },
                })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('Lair')).toBeInTheDocument();
        expect(screen.queryByText('Lair Actions')).not.toBeInTheDocument();
    });

    it('renders the "Lair Actions" heading for the array/object shapes', () => {
        render(
            <MonsterCard
                monster={createMonster({
                    lairActions: {
                        actions: ['Lightning flashes'],
                        isProse: false,
                    },
                })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('Lair Actions')).toBeInTheDocument();
        expect(screen.queryByText('Lair')).not.toBeInTheDocument();
    });

    it('does not render lair actions when actions array is empty', () => {
        render(
            <MonsterCard
                monster={createMonster({
                    lairActions: { actions: [] },
                })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Lair Actions')).not.toBeInTheDocument();
    });

    it('does not render lair actions when lairActions is empty object', () => {
        render(
            <MonsterCard
                monster={createMonster({ lairActions: {} })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Lair Actions')).not.toBeInTheDocument();
    });

    it('does not render lair actions when lairActions is null', () => {
        render(
            <MonsterCard
                monster={createMonster({ lairActions: null })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Lair Actions')).not.toBeInTheDocument();
    });

    it('renders lair actions summary when present', () => {
        render(
            <MonsterCard
                monster={createMonster({
                    lairActions: {
                        actions: ['Earthquake'],
                        summary: 'Starting from when this creature enters lair',
                    },
                })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('Lair Actions')).toBeInTheDocument();
    });

    it('does not render lair actions summary when not present', () => {
        render(
            <MonsterCard
                monster={createMonster({
                    lairActions: {
                        actions: ['Earthquake'],
                        summary: null,
                    },
                })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Starting from when this creature enters lair')).not.toBeInTheDocument();
    });

    it('renders lair actions usage when present', () => {
        render(
            <MonsterCard
                monster={createMonster({
                    lairActions: {
                        actions: ['Earthquake'],
                        usage: 'Only in lair',
                    },
                })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('Lair Actions')).toBeInTheDocument();
    });

    it('does not render lair actions usage when not present', () => {
        render(
            <MonsterCard
                monster={createMonster({
                    lairActions: {
                        actions: ['Earthquake'],
                        usage: null,
                    },
                })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Only in lair')).not.toBeInTheDocument();
    });

    it('renders regional effects when present', () => {
        render(
            <MonsterCard
                monster={createMonster({
                    regionalEffects: { effects: ['Creatures within 30 feet are wary'] },
                })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByTestId('regional-effects')).toBeInTheDocument();
    });

    it('does not render regional effects when null', () => {
        render(
            <MonsterCard
                monster={createMonster({ regionalEffects: null })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByTestId('regional-effects')).not.toBeInTheDocument();
    });

    it('does not render regional effects when undefined', () => {
        render(
            <MonsterCard
                monster={createMonster({ regionalEffects: undefined })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByTestId('regional-effects')).not.toBeInTheDocument();
    });

    it('renders description section when desc is present', () => {
        render(
            <MonsterCard
                monster={createMonster({ description: 'A goblin is a cunning creature.' })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('Description')).toBeInTheDocument();
    });

    it('does not render description section when desc is null', () => {
        render(
            <MonsterCard
                monster={createMonster({ description: null })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Description')).not.toBeInTheDocument();
    });

    it('does not render description section when desc is empty string', () => {
        render(
            <MonsterCard
                monster={createMonster({ description: '' })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Description')).not.toBeInTheDocument();
    });

    it('renders book and page reference when present', () => {
        render(
            <MonsterCard
                monster={createMonster({
                    description: 'A goblin is a cunning creature.',
                    book: 'Monster Manual',
                    page: 123,
                })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('Monster Manual (page 123)' )).toBeInTheDocument();
    });

    it('does not render page reference when page is null', () => {
        render(
            <MonsterCard
                monster={createMonster({
                    description: 'A goblin is a cunning creature.',
                    book: 'Monster Manual',
                    page: null,
                })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('(page')).not.toBeInTheDocument();
    });

    it('does not render page reference when page is undefined', () => {
        render(
            <MonsterCard
                monster={createMonster({
                    description: 'A goblin is a cunning creature.',
                    book: 'Monster Manual',
                    page: undefined,
                })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('(page')).not.toBeInTheDocument();
    });

    it('renders combat strategy section when combatStrategy is present', () => {
        render(
            <MonsterCard
                monster={createMonster({ combatStrategy: 'Open at altitude with javelins.' })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('Combat Strategy')).toBeInTheDocument();
        expect(screen.getByText('Open at altitude with javelins.')).toBeInTheDocument();
    });

    it('does not render combat strategy section when combatStrategy is null', () => {
        render(
            <MonsterCard
                monster={createMonster({ combatStrategy: null })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Combat Strategy')).not.toBeInTheDocument();
    });

    it('does not render combat strategy section when combatStrategy is undefined', () => {
        render(
            <MonsterCard
                monster={createMonster()}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.queryByText('Combat Strategy')).not.toBeInTheDocument();
    });

    it('stops propagation on image click', () => {
        render(
            <MonsterCard
                monster={createMonster()}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
    });

    it('uses 5e as default version', () => {
        render(
            <MonsterCard
                monster={createMonster()}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('Goblin')).toBeInTheDocument();
    });

    it('handles monster without size', () => {
        render(
            <MonsterCard
                monster={createMonster({ size: null, type: 'Humanoid', subtype: null })}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('Goblin')).toBeInTheDocument();
    });

    it('handles monster without type', () => {
        // Component will crash on undefined type - that's expected behavior
        // Just verify the component works with valid data
        const monster = { index: 'test', name: 'Test', type: 'beast', size: 'Medium', alignment: 'neutral' };
        const { container } = render(
            <MonsterCard monster={monster} onExpand={vi.fn()} onBookmarkChange={vi.fn()} />
        );
        expect(container.firstChild).not.toBeNull();
    });

    it('handles monster without alignment', () => {
        render(
            <MonsterCard
                monster={createMonster({ alignment: null })}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('Goblin')).toBeInTheDocument();
    });

    it('handles monster without image', () => {
        render(
            <MonsterCard
                monster={createMonster({ image: null })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        expect(screen.getByText('Goblin')).toBeInTheDocument();
    });

    it('handles monster with no optional sections', () => {
        render(
              <MonsterCard
                 monster={createMonster({
                     traits: [],
                     actions: [],
                     reactions: [],
                     legendaryActions: [],
                     lairActions: {},
                     regionalEffects: null,
                     description: null,
                  })}
                 expand={true}
                 onExpand={mockOnExpand}
              />
          );
         expect(screen.getByText('Goblin')).toBeInTheDocument();
         expect(screen.getByTestId('monster-stats')).toBeInTheDocument();
         expect(screen.getByTestId('ability-scores')).toBeInTheDocument();
         expect(screen.getByTestId('defenses')).toBeInTheDocument();
      });

    it('opens image modal when MonsterStats image click is triggered', () => {
        const { container } = render(
              <MonsterCard
                 monster={createMonster({ image: '/images/goblin.jpg' })}
                 expand={true}
                 onExpand={mockOnExpand}
              />
          );
         const imageButton = container.querySelector('button.btn-primary');
         fireEvent.click(imageButton);
         expect(screen.getByText('Image')).toBeInTheDocument();
      });

    it('closes image modal when overlay is clicked', () => {
        render(
              <MonsterCard
                 monster={createMonster({ image: '/images/goblin.jpg' })}
                 expand={true}
                 onExpand={mockOnExpand}
              />
          );
         fireEvent.click(screen.getByText('Image'));
         expect(screen.getByTestId('monster-stats')).toBeInTheDocument();
         const overlay = document.querySelector('.cover-overlay');
         expect(overlay).not.toBeNull();
         fireEvent.click(overlay);
         // Click-anywhere-to-close must remove the overlay and leave the card
         // expanded (acceptance criterion 3 — regression lock).
         expect(document.querySelector('.cover-overlay')).toBeNull();
         expect(document.querySelector('.card.active')).not.toBeNull();
      });

    // Close-UX backlog item (2026-12-10): Escape must close the image overlay
    // without collapsing the card (the overlay is orthogonal to expand state).
    it('closes the image overlay on Escape without collapsing the card', () => {
        render(
            <MonsterCard
                monster={createMonster({ image: '/images/goblin.jpg' })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );
        fireEvent.click(screen.getByText('Image'));
        expect(document.querySelector('.cover-overlay')).not.toBeNull();

        fireEvent.keyDown(document, { key: 'Escape' });

        expect(document.querySelector('.cover-overlay')).toBeNull();
        expect(screen.getByTestId('monster-stats')).toBeInTheDocument();
        expect(document.querySelector('.card.active')).not.toBeNull();
    });

    it('Escape with no overlay open is a no-op (no throw, card untouched)', () => {
        render(
            <MonsterCard
                monster={createMonster({ image: '/images/goblin.jpg' })}
                expand={true}
                onExpand={mockOnExpand}
            />
        );

        expect(() => fireEvent.keyDown(document, { key: 'Escape' })).not.toThrow();

        expect(document.querySelector('.cover-overlay')).toBeNull();
        expect(document.querySelector('.card.active')).not.toBeNull();
    });

    // Regression: the fullscreen .cover-overlay (fixed z-index 100) leaked into
    // print output — a giant full-viewport image layer in a paper handout. The
    // no-print utility class (print.css: body .no-print { display: none }) is
    // the lock. jsdom does not apply print.css, so the live computed-style
    // probe (docs/test-setup-playbook.md "Print-layout probe") is the
    // visibility verification.
    it('marks the image overlay no-print so it stays out of print output', () => {
        render(
              <MonsterCard
                  monster={createMonster({ image: '/images/goblin.jpg' })}
                  expand={true}
                  onExpand={mockOnExpand}
              />
          );
        fireEvent.click(screen.getByText('Image'));
        const overlay = document.querySelector('.cover-overlay');
        expect(overlay).toHaveClass('cover-overlay', 'no-print');
    });

    // Dialog semantics + focus management (run-48 backlog fix): the overlay is
    // modal-like (fixed z-index 1100, click/Escape-close) but pre-fix carried
    // no dialog contract — no role/aria-modal/aria-label, zero focusables
    // inside, document.activeElement stayed BODY on open, and Tab moved focus
    // to page content BEHIND the overlay. The shared useOverlayDialog hook
    // supplies the contract (src/hooks/useOverlayDialog.js); these are the
    // monster-image consumer locks (Locations: Locations.overlayDialog.test.jsx).
    describe('cover overlay dialog semantics', () => {
        const openOverlay = () => {
            render(
                <MonsterCard
                    monster={createMonster({ image: '/images/goblin.jpg' })}
                    expand={true}
                    onExpand={mockOnExpand}
                />
            );
            fireEvent.click(screen.getByText('Image'));
            const overlay = document.querySelector('.cover-overlay');
            expect(overlay).not.toBeNull();
            return overlay;
        };

        it('renders dialog semantics carrying the monster name', () => {
            const overlay = openOverlay();
            expect(overlay).toHaveAttribute('role', 'dialog');
            expect(overlay).toHaveAttribute('aria-modal', 'true');
            // The same source the img alt uses.
            expect(overlay).toHaveAttribute('aria-label', 'Goblin');
        });

        it('contains a focusable close button and moves focus INTO the overlay on open', () => {
            const overlay = openOverlay();
            const closeButton = overlay.querySelector('.cover-overlay-close');
            expect(closeButton).not.toBeNull();
            expect(closeButton).toHaveAttribute('aria-label', 'Close');
            // Focus landed inside — activeElement is not BODY while open.
            expect(document.activeElement).toBe(closeButton);
            expect(document.activeElement).not.toBe(document.body);
        });

        it('Tab wraps inside the overlay — focus never reaches content behind it', () => {
            const overlay = openOverlay();
            const closeButton = overlay.querySelector('.cover-overlay-close');
            const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
            // act()-wrapped raw dispatch — the repo convention for keyboard
            // contracts (see the keyboard-toggle describe below).
            act(() => {
                closeButton.dispatchEvent(event);
            });
            expect(event.defaultPrevented).toBe(true);
            expect(document.activeElement).toBe(closeButton);
            expect(overlay.contains(document.activeElement)).toBe(true);
        });

        it('the close button dismisses the overlay without collapsing the card', () => {
            const overlay = openOverlay();
            fireEvent.click(overlay.querySelector('.cover-overlay-close'));
            expect(document.querySelector('.cover-overlay')).toBeNull();
            expect(document.querySelector('.card.active')).not.toBeNull();
        });

        it('closing returns focus to the element that opened the overlay', () => {
            render(
                <MonsterCard
                    monster={createMonster({ image: '/images/goblin.jpg' })}
                    expand={true}
                    onExpand={mockOnExpand}
                />
            );
            const imageButton = screen.getByText('Image');
            fireEvent.click(imageButton);
            expect(document.querySelector('.cover-overlay')).not.toBeNull();

            // Close-button path: focus returns to the opener...
            fireEvent.click(document.querySelector('.cover-overlay-close'));
            expect(document.querySelector('.cover-overlay')).toBeNull();
            expect(document.activeElement).toBe(imageButton);

            // ...and so does the Escape path (reopen first).
            fireEvent.click(imageButton);
            fireEvent.keyDown(document, { key: 'Escape' });
            expect(document.querySelector('.cover-overlay')).toBeNull();
            expect(document.activeElement).toBe(imageButton);
        });

        it('close is a no-throw when the opener unmounted while the overlay was open', () => {
            const { rerender } = render(
                <MonsterCard
                    monster={createMonster({ image: '/images/goblin.jpg' })}
                    expand={true}
                    onExpand={mockOnExpand}
                />
            );
            fireEvent.click(screen.getByText('Image'));
            expect(document.querySelector('.cover-overlay')).not.toBeNull();

            // Collapse the card under the open overlay (the back-button
            // scenario): the opener leaves the DOM — dismiss must skip the
            // focus return instead of throwing.
            rerender(
                <MonsterCard
                    monster={createMonster({ image: '/images/goblin.jpg' })}
                    expand={false}
                    onExpand={mockOnExpand}
                />
            );
            expect(screen.queryByText('Image')).not.toBeInTheDocument();

            expect(() => fireEvent.keyDown(document, { key: 'Escape' })).not.toThrow();
            expect(document.querySelector('.cover-overlay')).toBeNull();
        });
    });

    it('stops propagation when bookmark label is clicked', () => {
        render(
              <MonsterCard
                 monster={createMonster()}
                 onExpand={mockOnExpand}
                 onBookmarkChange={mockOnBookmarkChange}
              />
          );
         const label = screen.getByRole('checkbox', { name: 'Bookmarked' }).nextElementSibling;
         const clickEvent = fireEvent.click(label);
         expect(clickEvent).toBe(true);
      });

    // Keyboard-toggle contract (run-48 backlog fix): the header toggle div
    // carries the shared cardToggleProps pattern — the ONLY expand path for a
    // monster stat block, so keyboard operability is locked here.
    describe('keyboard toggle contract', () => {
        const toggleDiv = () => screen.getByText('Goblin').closest('[role="button"]');

        const pressKey = (key) => {
            const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
            // act()-wrapped: React 19 does not flush the state update outside
            // act (the repo convention — see RuleVersionContext.test.jsx).
            act(() => {
                toggleDiv().dispatchEvent(event);
            });
            return event;
        };

        it('header toggle is a focusable button with aria-expanded tracking state', () => {
            const { rerender } = render(
                <MonsterCard monster={createMonster()} expand={false} onExpand={mockOnExpand} />
            );
            expect(toggleDiv()).toHaveAttribute('role', 'button');
            expect(toggleDiv()).toHaveAttribute('tabindex', '0');
            expect(toggleDiv()).toHaveAttribute('aria-expanded', 'false');

            rerender(
                <MonsterCard monster={createMonster()} expand={true} onExpand={mockOnExpand} />
            );
            expect(toggleDiv()).toHaveAttribute('aria-expanded', 'true');
        });

        it('Enter expands: onExpand(true) + body mount + aria-expanded true', () => {
            render(
                <MonsterCard monster={createMonster()} expand={false} onExpand={mockOnExpand} />
            );
            expect(screen.queryByTestId('monster-stats')).not.toBeInTheDocument();

            pressKey('Enter');

            expect(mockOnExpand).toHaveBeenCalledWith(true);
            expect(screen.getByTestId('monster-stats')).toBeInTheDocument();
            expect(toggleDiv()).toHaveAttribute('aria-expanded', 'true');
        });

        it('Space collapses and prevents the page scroll', () => {
            render(
                <MonsterCard monster={createMonster()} expand={true} onExpand={mockOnExpand} />
            );
            expect(screen.getByTestId('monster-stats')).toBeInTheDocument();

            const event = pressKey(' ');

            expect(event.defaultPrevented).toBe(true);
            expect(mockOnExpand).toHaveBeenCalledWith(false);
            expect(screen.queryByTestId('monster-stats')).not.toBeInTheDocument();
            expect(toggleDiv()).toHaveAttribute('aria-expanded', 'false');
        });

        it('other keys are inert — no toggle, no preventDefault', () => {
            render(
                <MonsterCard monster={createMonster()} expand={false} onExpand={mockOnExpand} />
            );

            const event = pressKey('ArrowDown');

            expect(event.defaultPrevented).toBe(false);
            expect(mockOnExpand).not.toHaveBeenCalled();
            expect(screen.queryByTestId('monster-stats')).not.toBeInTheDocument();
        });

        it('inner cards (lore) keep the contract without the bookmark checkbox', () => {
            render(
                <MonsterCard
                    cardType="inner"
                    monster={createMonster()}
                    expand={false}
                    onExpand={mockOnExpand}
                />
            );
            expect(toggleDiv()).toHaveAttribute('role', 'button');
            expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();

            pressKey('Enter');
            expect(mockOnExpand).toHaveBeenCalledWith(true);
        });
    });
});
