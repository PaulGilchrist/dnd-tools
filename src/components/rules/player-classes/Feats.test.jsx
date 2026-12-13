// @maintained-by-ai 2026-12-13
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import Feats from './Feats';

describe('Feats', () => {
    it.each([
        ['null', null],
        ['zero', 0],
        ['undefined', undefined],
    ])('renders nothing when level is %s', (_label, level) => {
        const { container } = render(<Feats level={level} />);
        expect(container.firstChild).toBeNull();
    });

    it('renders nothing below level 4', () => {
        const { container } = render(<Feats level={3} />);
        expect(container.firstChild).toBeNull();
    });

    it.each([
        [4, 1],
        [8, 2],
        [12, 3],
        [16, 4],
        [20, 5],
    ])('displays %i feat(s) at level %i', (level, expected) => {
        const { container } = render(<Feats level={level} />);
        expect(container.textContent).toMatch(new RegExp(`Feats:\\s*${expected}`));
    });
});