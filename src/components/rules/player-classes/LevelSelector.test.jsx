// @maintained-by-ai 2026-12-13
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import LevelSelector from './LevelSelector';

describe('LevelSelector', () => {
    const mockPlayerClass = {
        class_levels: [
            { level: 1 },
            { level: 2 },
            { level: 3 },
        ],
    };

    const onShowLevel = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it.each([
        ['no playerClass', null],
        ['a playerClass without class_levels', {}],
    ])('renders nothing given %s', (_label, playerClass) => {
        const { container } = render(
            <LevelSelector
                playerClass={playerClass}
                shownLevel={1}
                onShowLevel={onShowLevel}
            />
        );
        expect(container.firstChild).toBeNull();
    });

    it('renders the Choose Level heading with a button per level', () => {
        render(
            <LevelSelector
                playerClass={mockPlayerClass}
                shownLevel={1}
                onShowLevel={onShowLevel}
            />
        );
        expect(screen.getByText('Choose Level')).toBeInTheDocument();
        ['1', '2', '3'].forEach((level) => {
            expect(screen.getByText(level)).toBeInTheDocument();
        });
    });

    it('marks only the shown level active', () => {
        render(
            <LevelSelector
                playerClass={mockPlayerClass}
                shownLevel={2}
                onShowLevel={onShowLevel}
            />
        );
        // `active` is the styled selection state (.btn-outline-primary.active in index.css).
        expect(screen.getByText('2')).toHaveClass('active');
        expect(screen.getByText('1')).not.toHaveClass('active');
        expect(screen.getByText('3')).not.toHaveClass('active');
    });

    it('reports the clicked level via onShowLevel', () => {
        render(
            <LevelSelector
                playerClass={mockPlayerClass}
                shownLevel={1}
                onShowLevel={onShowLevel}
            />
        );
        screen.getByText('3').click();
        expect(onShowLevel).toHaveBeenCalledWith(3);
    });
});