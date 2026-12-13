// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import MonsterStats from './MonsterStats';

// Covered elsewhere — NOT repeated here: thumbnail src derivation from the
// monster index and the onError load-failure fallback (MonsterStats.imageFallback
// .test.jsx), index → image-URL sweep (src/utils/monsterImages.test.js).

describe('MonsterStats', () => {
    const mockHandleImageClick = vi.fn();

    const createMonster = (overrides = {}) => ({
        name: 'Goblin',
        armorClass: 15,
        armorClassDetails: 'natural armor',
        hitPoints: 45,
        hitDice: '5d10',
        initiativeDetails: '+2',
        speed: { walk: '30 ft.' },
        ...overrides,
    });

    const renderStats = (monster) =>
        render(<MonsterStats monster={monster} handleImageClick={mockHandleImageClick} />);

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('returns null when monster is not provided', () => {
        const { container } = render(<MonsterStats monster={null} handleImageClick={mockHandleImageClick} />);
        expect(container.firstChild).toBeNull();
    });

    it('displays armor class with details and the spell-slot scaling note', () => {
        renderStats(createMonster({ armorClassScalesWithSlot: true }));
        const statBlock = screen.getByText(/Armor Class:/).parentElement;
        expect(statBlock).toHaveTextContent('Armor Class:');
        expect(statBlock).toHaveTextContent('15');
        expect(statBlock).toHaveTextContent('(natural armor)');
        expect(statBlock).toHaveTextContent('(scales with spell slot)');
    });

    it('displays hit points and hit dice', () => {
        renderStats(createMonster());
        const statBlock = screen.getByText(/Hit Points:/).parentElement;
        expect(statBlock).toHaveTextContent('Hit Points:');
        expect(statBlock).toHaveTextContent('45');
        expect(statBlock).toHaveTextContent('(5d10)');
    });

    // `initiative_details` is the printed string; `initiative` is the raw number
    // (488 monsters carry only the number, incl. 0 and negatives — the '+' sign
    // and the falsy-0 guard are the easy-to-break parts of the fallback).
    it.each([
        [{ initiativeDetails: '+2' }, '+2'],
        [{ initiativeDetails: null, initiative: 3 }, '+3'],
        [{ initiativeDetails: null, initiative: 0 }, '+0'],
        [{ initiativeDetails: null, initiative: -1 }, '-1'],
        [{ initiativeDetails: null }, null],
    ])('renders the initiative line for %j', (overrides, expected) => {
        renderStats(createMonster(overrides));
        if (expected === null) {
            expect(screen.queryByText(/Initiative:/)).not.toBeInTheDocument();
        } else {
            expect(screen.getByText(/Initiative:/).parentElement).toHaveTextContent(expected);
        }
    });

    it('renders every available speed mode on the speed line', () => {
        renderStats(createMonster({
            speed: {
                walk: '30 ft.',
                burrow: '20 ft.',
                climb: '25 ft.',
                fly: '40 ft.',
                hover: true,
                swim: '30 ft.',
                other: ['can\'t breathe underwater'],
            },
        }));
        expect(screen.getByText(/Speed:/).parentElement).toHaveTextContent(
            '30 ft., burrow 20 ft., climb 25 ft., fly 40 ft. (hover), swim 30 ft., can\'t breathe underwater'
        );
    });

    // Missing walk speed degrades to "0 ft." and absent speed data must not
    // crash the optional-chain branches.
    it.each([[{}], [undefined]])('falls back to 0 ft. when speed is %j', (speed) => {
        renderStats(createMonster({ speed }));
        expect(screen.getByText(/Speed:/).parentElement).toHaveTextContent('0 ft.');
    });

    // The thumbnail is a real opener even when no image file exists on disk:
    // presence plus the click contract in one pass (image:null = no art file).
    it('renders the thumbnail (even without image art) and opens on click', () => {
        renderStats(createMonster({ image: null }));
        const thumbnail = screen.getByRole('button', { name: 'View Goblin image' });
        thumbnail.click();
        expect(mockHandleImageClick).toHaveBeenCalledTimes(1);
    });

    // Keyboard-operable opener contract (run-48 dialog/focus fix): the thumbnail
    // is a real tab stop (role=button + tabIndex 0) so the cover overlay can
    // return focus to it on close, and Enter/Space open it — pre-fix the
    // fullscreen image was mouse-only. The Space preventDefault mirrors
    // cardToggleProps (Space must never scroll the page); other keys stay inert.
    const pressKey = (key) => {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        // act()-wrapped raw dispatch — the repo convention for keyboard
        // contracts (React 19 does not flush state updates outside act; see
        // MonsterCard.test.jsx's keyboard-toggle describe).
        act(() => {
            screen.getByRole('button', { name: 'View Goblin image' }).dispatchEvent(event);
        });
        return event;
    };

    it('thumbnail is a keyboard-operable opener: Enter/Space open, other keys are inert', () => {
        renderStats(createMonster());
        expect(screen.getByRole('button', { name: 'View Goblin image' }))
            .toHaveAttribute('tabindex', '0');

        pressKey('Enter');
        expect(mockHandleImageClick).toHaveBeenCalledTimes(1);

        const spaceEvent = pressKey(' ');
        expect(spaceEvent.defaultPrevented).toBe(true);
        expect(mockHandleImageClick).toHaveBeenCalledTimes(2);

        const arrowEvent = pressKey('ArrowDown');
        expect(arrowEvent.defaultPrevented).toBe(false);
        expect(mockHandleImageClick).toHaveBeenCalledTimes(2);
    });
});
