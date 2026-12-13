// @maintained-by-ai 2026-12-12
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

    // Expanded-card render used by every section-visibility test below.
    const renderExpanded = (overrides = {}) =>
        render(<MonsterCard monster={createMonster(overrides)} expand onExpand={mockOnExpand} />);

    // Opens the image overlay via the (mocked) MonsterStats image button.
    const openImageOverlay = () => {
        renderExpanded();
        fireEvent.click(screen.getByText('Image'));
        const overlay = document.querySelector('.cover-overlay');
        expect(overlay).not.toBeNull();
        return overlay;
    };

    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('guard and header', () => {
        it.each([
            ['null', null],
            ['undefined', undefined],
        ])('returns nothing when monster is %s', (_label, monster) => {
            const { container } = render(<MonsterCard monster={monster} />);
            expect(container.firstChild).toBeNull();
        });

        it('displays name, size, lowercased type, subtype and alignment', () => {
            render(<MonsterCard monster={createMonster()} onExpand={mockOnExpand} />);
            expect(screen.getByText('Goblin')).toBeInTheDocument();
            const header = document.querySelector('i');
            expect(header.textContent).toContain('Small');
            expect(header.textContent).toContain('humanoid');
            expect(header.textContent).toContain('(Goblinoid)');
            expect(header.textContent).toContain('neutral evil');
        });

        it.each([
            ['subtype equals type', { subtype: 'Humanoid', type: 'Humanoid' }, '(Humanoid)'],
            ['subtype absent', { subtype: null }, '(Goblinoid)'],
        ])('omits the subtype when %s', (_label, overrides, suppressed) => {
            render(<MonsterCard monster={createMonster(overrides)} onExpand={mockOnExpand} />);
            expect(screen.queryByText(suppressed)).not.toBeInTheDocument();
        });

        it('uses the monster index as the card id', () => {
            const { container } = render(
                <MonsterCard monster={createMonster()} onExpand={mockOnExpand} />
            );
            expect(container.querySelector('#goblin')).toBeInTheDocument();
        });
    });

    describe('cardType', () => {
        it('defaults to an outer card: bookmark checkbox shown, no inner class', () => {
            const { container } = render(
                <MonsterCard monster={createMonster()} onExpand={mockOnExpand} />
            );
            expect(screen.getByRole('checkbox', { name: 'Bookmarked' })).toBeInTheDocument();
            expect(container.querySelector('.card')).not.toHaveClass('inner');
        });

        it('inner card hides the bookmark checkbox and gets the inner class', () => {
            const { container } = render(
                <MonsterCard cardType="inner" monster={createMonster()} onExpand={mockOnExpand} />
            );
            expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
            expect(container.querySelector('.card')).toHaveClass('inner');
        });
    });

    describe('expand / collapse', () => {
        it('collapsed by default: no card body, no active class', () => {
            const { container } = render(
                <MonsterCard monster={createMonster()} expand={false} onExpand={mockOnExpand} />
            );
            expect(screen.queryByTestId('monster-stats')).not.toBeInTheDocument();
            expect(container.querySelector('.card')).not.toHaveClass('active');
        });

        it('expanded: renders stats, ability scores and defenses, and marks the card active', () => {
            const { container } = render(
                <MonsterCard monster={createMonster()} expand onExpand={mockOnExpand} />
            );
            expect(screen.getByTestId('monster-stats')).toBeInTheDocument();
            expect(screen.getByTestId('ability-scores')).toBeInTheDocument();
            expect(screen.getByTestId('defenses')).toBeInTheDocument();
            expect(container.querySelector('.card')).toHaveClass('active');
        });

        it('syncs when the expand prop changes externally', () => {
            const { rerender } = render(
                <MonsterCard monster={createMonster()} expand={false} onExpand={mockOnExpand} />
            );
            expect(screen.queryByTestId('monster-stats')).not.toBeInTheDocument();

            rerender(
                <MonsterCard monster={createMonster()} expand onExpand={mockOnExpand} />
            );
            expect(screen.getByTestId('monster-stats')).toBeInTheDocument();
        });

        it.each([
            ['from collapsed', false, true],
            ['from expanded', true, false],
        ])('header click toggles %s: calls onExpand and updates the body', (_label, start, expected) => {
            render(
                <MonsterCard monster={createMonster()} expand={start} onExpand={mockOnExpand} />
            );
            fireEvent.click(screen.getByText('Goblin').closest('[role="button"]'));
            expect(mockOnExpand).toHaveBeenCalledWith(expected);
            if (expected) {
                expect(screen.getByTestId('monster-stats')).toBeInTheDocument();
            } else {
                expect(screen.queryByTestId('monster-stats')).not.toBeInTheDocument();
            }
        });

        // Regression (run1#44): onExpand is optional — the parent notification
        // must never throw when the prop is omitted; both header toggle paths
        // (mouse click and the shared cardToggleProps keyboard contract) still
        // update the card's own local expansion.
        it('toggles with no onExpand prop: no throw on click or keyboard, body and aria still update', () => {
            render(<MonsterCard monster={createMonster()} expand={false} />);
            const toggle = screen.getByText('Goblin').closest('[role="button"]');

            expect(() => fireEvent.click(toggle)).not.toThrow();
            expect(screen.getByTestId('monster-stats')).toBeInTheDocument();
            expect(toggle).toHaveAttribute('aria-expanded', 'true');

            expect(() => fireEvent.keyDown(toggle, { key: 'Enter' })).not.toThrow();
            expect(screen.queryByTestId('monster-stats')).not.toBeInTheDocument();
            expect(toggle).toHaveAttribute('aria-expanded', 'false');
        });
    });

    describe('bookmark', () => {
        it.each([
            [{ bookmarked: false }, true],
            [{ bookmarked: true }, false],
        ])('checkbox change reports the new state for %j', (overrides, expected) => {
            render(
                <MonsterCard
                    monster={createMonster(overrides)}
                    onExpand={mockOnExpand}
                    onBookmarkChange={mockOnBookmarkChange}
                />
            );
            fireEvent.click(screen.getByRole('checkbox', { name: 'Bookmarked' }));
            expect(mockOnBookmarkChange).toHaveBeenCalledWith('goblin', expected);
        });

        it.each([
            [true, true],
            [false, false],
            [null, false],
            [undefined, false],
        ])('checkbox reflects bookmarked=%s as checked=%s', (bookmarked, checked) => {
            render(
                <MonsterCard
                    monster={createMonster({ bookmarked })}
                    onExpand={mockOnExpand}
                    onBookmarkChange={mockOnBookmarkChange}
                />
            );
            const checkbox = screen.getByRole('checkbox', { name: 'Bookmarked' });
            if (checked) {
                expect(checkbox).toBeChecked();
            } else {
                expect(checkbox).not.toBeChecked();
            }
        });

        it('clicking the label activates the bookmark exactly once and never toggles the card', () => {
            render(
                <MonsterCard
                    monster={createMonster()}
                    onExpand={mockOnExpand}
                    onBookmarkChange={mockOnBookmarkChange}
                />
            );
            fireEvent.click(screen.getByText('Bookmarked'));
            expect(mockOnBookmarkChange).toHaveBeenCalledTimes(1);
            expect(mockOnBookmarkChange).toHaveBeenCalledWith('goblin', true);
            expect(mockOnExpand).not.toHaveBeenCalled();
        });
    });

    describe('optional sections (expanded)', () => {
        // Shared falsy shapes every optional list section must suppress on.
        const absent = [
            ['empty', []],
            ['null', null],
            ['undefined', undefined],
        ];

        it('renders the traits section when traits exist', () => {
            renderExpanded({ traits: [{ name: 'Ambush' }] });
            expect(screen.getByTestId('actions-traits')).toBeInTheDocument();
        });

        it.each(absent)('hides the traits section when traits is %s', (_label, traits) => {
            renderExpanded({ traits });
            expect(screen.queryByTestId('actions-traits')).not.toBeInTheDocument();
        });

        it('renders the Actions section with its header when actions exist', () => {
            renderExpanded();
            expect(screen.getByText('Actions')).toBeInTheDocument();
            expect(screen.getByTestId('actions-actions')).toBeInTheDocument();
        });

        it.each(absent)('hides the Actions section when actions is %s', (_label, actions) => {
            renderExpanded({ actions });
            expect(screen.queryByText('Actions')).not.toBeInTheDocument();
        });

        it('renders the Bonus Actions section when bonusActions exist', () => {
            renderExpanded({ bonusActions: [{ name: 'Shape-Shift' }] });
            expect(screen.getByText('Bonus Actions')).toBeInTheDocument();
            expect(screen.getByTestId('actions-bonusActions')).toBeInTheDocument();
        });

        it.each(absent)('hides the Bonus Actions section when bonusActions is %s', (_label, bonusActions) => {
            renderExpanded({ bonusActions });
            expect(screen.queryByText('Bonus Actions')).not.toBeInTheDocument();
        });

        it('renders the Reactions section when reactions exist', () => {
            renderExpanded({ reactions: [{ name: 'Opportune Attack' }] });
            expect(screen.getByText('Reactions')).toBeInTheDocument();
            expect(screen.getByTestId('reactions')).toBeInTheDocument();
        });

        it.each(absent)('hides the Reactions section when reactions is %s', (_label, reactions) => {
            renderExpanded({ reactions });
            expect(screen.queryByText('Reactions')).not.toBeInTheDocument();
        });

        it('renders the Legendary Actions section when they exist', () => {
            renderExpanded({ legendaryActions: [{ name: 'Wing Attack' }] });
            expect(screen.getByText('Legendary Actions')).toBeInTheDocument();
            expect(screen.getByTestId('legendary-actions')).toBeInTheDocument();
        });

        it.each(absent)('hides the Legendary Actions section when they are %s', (_label, legendaryActions) => {
            renderExpanded({ legendaryActions });
            expect(screen.queryByText('Legendary Actions')).not.toBeInTheDocument();
        });

        it('renders the lair actions with heading and action list', () => {
            renderExpanded({ lairActions: { actions: ['Lightning flashes'] } });
            expect(screen.getByText('Lair Actions')).toBeInTheDocument();
            expect(screen.getByTestId('actions-lairActions')).toBeInTheDocument();
        });

        it('uses the "Lair" heading for the bare-string prose shape', () => {
            renderExpanded({
                lairActions: {
                    actions: ['The hag’s lair is a muddy cave.'],
                    summary: null,
                    usage: null,
                    isProse: true,
                },
            });
            expect(screen.getByText('Lair')).toBeInTheDocument();
            expect(screen.queryByText('Lair Actions')).not.toBeInTheDocument();
        });

        it.each([
            ['an empty actions array', { actions: [] }],
            ['an empty object', {}],
            ['null', null],
        ])('hides the lair section when lairActions has %s', (_label, lairActions) => {
            renderExpanded({ lairActions });
            expect(screen.queryByText(/Lair/)).not.toBeInTheDocument();
        });

        it('renders the lair summary and usage prose when present', () => {
            renderExpanded({
                lairActions: {
                    actions: ['Earthquake'],
                    summary: 'Starting from when this creature enters lair',
                    usage: 'Only in lair',
                },
            });
            expect(screen.getByText('Starting from when this creature enters lair')).toBeInTheDocument();
            expect(screen.getByText('Only in lair')).toBeInTheDocument();
        });

        it('renders regional effects when the object has content', () => {
            renderExpanded({ regionalEffects: { effects: ['Creatures within 30 feet are wary'] } });
            expect(screen.getByTestId('regional-effects')).toBeInTheDocument();
        });

        it.each([
            ['an empty object', {}],
            ['null', null],
            ['undefined', undefined],
        ])('hides regional effects when they are %s', (_label, regionalEffects) => {
            renderExpanded({ regionalEffects });
            expect(screen.queryByTestId('regional-effects')).not.toBeInTheDocument();
        });

        it('renders the Description section when a description is present', () => {
            renderExpanded({ description: 'A goblin is a cunning creature.' });
            expect(screen.getByText('Description')).toBeInTheDocument();
        });

        it.each([
            ['null', null],
            ['empty string', ''],
        ])('hides the Description section when description is %s', (_label, description) => {
            renderExpanded({ description });
            expect(screen.queryByText('Description')).not.toBeInTheDocument();
        });

        // Citation policy (run1#44): the 5e and 2024 monsters merged into one file
        // (public/data/monsters.json), so a page number cannot be accurate for both
        // versions — the citation renders the BOOK NAME ONLY, never "(page N)".
        it('renders the book name alone when book and page are present', () => {
            renderExpanded({
                description: 'A goblin is a cunning creature.',
                book: 'Monster Manual',
                page: 123,
            });
            expect(screen.getByText('Monster Manual')).toBeInTheDocument();
            expect(screen.queryByText(/\(page/)).not.toBeInTheDocument();
        });

        it.each([
            ['null', null],
            ['undefined', undefined],
        ])('renders the book alone when page is %s', (_label, page) => {
            renderExpanded({
                description: 'A goblin is a cunning creature.',
                book: 'Monster Manual',
                page,
            });
            expect(screen.getByText('Monster Manual')).toBeInTheDocument();
            expect(screen.queryByText(/\(page/)).not.toBeInTheDocument();
        });

        // Dangling-page shape (real monster `acolyte`: page 342, book null): with no
        // book there is no citation at all — never a bare "(page 342)".
        it('omits the whole citation when book is missing but a page number is present', () => {
            renderExpanded({
                description: 'A goblin is a cunning creature.',
                book: null,
                page: 342,
            });
            expect(screen.queryByText(/Monster Manual/)).not.toBeInTheDocument();
            expect(screen.queryByText(/\(page/)).not.toBeInTheDocument();
            expect(screen.queryByText(/342/)).not.toBeInTheDocument();
        });

        it('renders the Combat Strategy section when present', () => {
            renderExpanded({ combatStrategy: 'Open at altitude with javelins.' });
            expect(screen.getByText('Combat Strategy')).toBeInTheDocument();
            expect(screen.getByText('Open at altitude with javelins.')).toBeInTheDocument();
        });

        it.each([
            ['null', null],
            ['undefined', undefined],
        ])('hides the Combat Strategy section when it is %s', (_label, combatStrategy) => {
            renderExpanded({ combatStrategy });
            expect(screen.queryByText('Combat Strategy')).not.toBeInTheDocument();
        });
    });

    describe('robustness', () => {
        it('renders the header when optional fields are missing', () => {
            render(
                <MonsterCard
                    monster={createMonster({ size: null, subtype: null, alignment: null, image: null })}
                    onExpand={mockOnExpand}
                />
            );
            expect(screen.getByText('Goblin')).toBeInTheDocument();
        });

        // Regression (run1#44): `monster.type.toLowerCase()` was unguarded — a
        // type-less monster threw TypeError and crashed the whole render. The
        // header must degrade the way its sibling optional fields do (skip the
        // absent fragment) while the rest of the card still shows.
        it.each([
            ['null', null],
            ['undefined', undefined],
        ])('type-less monster (type is %s): renders without crashing, keeps the other header fields, body still mounts', (_label, type) => {
            renderExpanded({ type });
            expect(screen.getByText('Goblin')).toBeInTheDocument();
            const header = document.querySelector('i');
            expect(header.textContent).toContain('Small');
            expect(header.textContent).toContain('(Goblinoid)');
            expect(header.textContent).toContain('neutral evil');
            expect(screen.getByTestId('monster-stats')).toBeInTheDocument();
        });
    });

    describe('image overlay', () => {
        it('image click opens a dialog overlay carrying the monster name and image', () => {
            const overlay = openImageOverlay();
            // The consumer spreads useOverlayDialog's dialogProps — the overlay
            // carries the dialog semantics. The hook's own values (and focus /
            // Tab / focus-return behavior) are locked in
            // src/hooks/useOverlayDialog.test.js; this locks MonsterCard's wiring.
            expect(overlay).toHaveAttribute('role', 'dialog');
            expect(overlay).toHaveAttribute('aria-modal', 'true');
            expect(overlay).toHaveAttribute('aria-label', 'Goblin');
            const img = overlay.querySelector('img');
            expect(img).toHaveAttribute('alt', 'Goblin');
            expect(img).toHaveAttribute('src', expect.stringContaining('images/goblin.jpg'));
        });

        it('clicking the overlay dismisses it and leaves the card expanded', () => {
            openImageOverlay();
            fireEvent.click(document.querySelector('.cover-overlay'));
            // Click-anywhere-to-close must remove the overlay and leave the card
            // expanded (acceptance criterion 3 — regression lock).
            expect(document.querySelector('.cover-overlay')).toBeNull();
            expect(document.querySelector('.card.active')).not.toBeNull();
        });

        it('Escape closes the overlay without collapsing the card', () => {
            openImageOverlay();
            fireEvent.keyDown(document, { key: 'Escape' });
            expect(document.querySelector('.cover-overlay')).toBeNull();
            expect(screen.getByTestId('monster-stats')).toBeInTheDocument();
            expect(document.querySelector('.card.active')).not.toBeNull();
        });

        it('marks the overlay no-print so it stays out of print output', () => {
            const overlay = openImageOverlay();
            expect(overlay).toHaveClass('cover-overlay', 'no-print');
        });

        // Dialog wiring smoke (run1#44 tidy-up 4/22): the useOverlayDialog hook's
        // own contract — the dialog-semantics values, focus-into on open, the Tab
        // trap, focus return on dismiss, and the unmounted-opener guard — is now
        // locked by the dedicated src/hooks/useOverlayDialog.test.js. The open-time
        // dialogProps spread is proven in the open test above; what remains here is
        // the consumer's own close-button wiring (its click bubbles to the surface
        // dismiss). The full parallel consumer lock is Locations.overlayDialog.test.
        // jsx — intentionally untouched, it carries the unique img-error lock.
        it('the close button dismisses the overlay and keeps the card expanded', () => {
            const overlay = openImageOverlay();
            const closeButton = overlay.querySelector('.cover-overlay-close');
            expect(closeButton).toHaveAttribute('aria-label', 'Close');
            fireEvent.click(closeButton);
            expect(document.querySelector('.cover-overlay')).toBeNull();
            expect(document.querySelector('.card.active')).not.toBeNull();
        });
    });

    // Keyboard-toggle contract (run1#72 tidy-up 6/22, ConditionItem precedent):
    // the cardToggleProps contract itself — role/tabIndex/aria-expanded values,
    // Enter/Space keydown semantics (preventDefault + event forwarding) and the
    // inertness of other keys — is locked once in src/utils/cardToggleProps.test.jsx
    // (its header comment delegates the live wiring on real lanes back here).
    // What remains is the wiring: MonsterCard's header spreads those props, and
    // the keydown path reports a boolean to onExpand (not the forwarded event)
    // while flipping the card's own expansion (toggleDetails in MonsterCard.jsx).
    describe('keyboard toggle contract', () => {
        it('header toggle is a focusable button and Enter reports the inverted state as a boolean', () => {
            render(
                <MonsterCard monster={createMonster()} expand={false} onExpand={mockOnExpand} />
            );
            const toggle = screen.getByText('Goblin').closest('[role="button"]');

            // Spread wiring on the real header — the attribute contract values
            // themselves are the util's; this pins that the lane actually spreads.
            expect(toggle).toHaveAttribute('role', 'button');
            expect(toggle).toHaveAttribute('tabindex', '0');
            expect(toggle).toHaveAttribute('aria-expanded', 'false');

            const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
            // act()-wrapped: React 19 does not flush the state update outside
            // act (the repo convention — see RuleVersionContext.test.jsx).
            act(() => {
                toggle.dispatchEvent(event);
            });

            expect(event.defaultPrevented).toBe(true);
            expect(mockOnExpand).toHaveBeenCalledWith(true);
            expect(screen.getByTestId('monster-stats')).toBeInTheDocument();
            expect(toggle).toHaveAttribute('aria-expanded', 'true');
        });
    });
});