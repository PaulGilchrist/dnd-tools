// @maintained-by-ai 2026-12-13
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import BackToTop from './BackToTop';

// jsdom reports scrollY as 0; the component's mount effect reads it directly
// (window.scrollY > 400 gates rendering). defineProperty mirrors the
// repo's stub convention for jsdom gaps (offsetHeight in RulesSearch.test.jsx).
const setScrollY = (value) => {
    Object.defineProperty(window, 'scrollY', { configurable: true, value });
};

describe('BackToTop', () => {
    afterEach(() => {
        setScrollY(0);
        vi.restoreAllMocks();
    });

    it.each([
        [0, false],
        [400, false],
        [800, true],
    ])('shows the button at mount when scrollY is %i', (scrollY, visible) => {
        setScrollY(scrollY);

        render(<BackToTop />);

        const button = screen.queryByRole('button', { name: 'Back to top' });
        if (visible) {
            expect(button).toBeInTheDocument();
        } else {
            expect(button).toBeNull();
        }
    });

    it('shows and hides as scroll events cross the threshold', () => {
        setScrollY(800);

        render(<BackToTop />);
        expect(screen.getByRole('button', { name: 'Back to top' })).toBeInTheDocument();

        setScrollY(100);
        fireEvent.scroll(window);
        expect(screen.queryByRole('button', { name: 'Back to top' })).toBeNull();

        setScrollY(800);
        fireEvent.scroll(window);
        expect(screen.getByRole('button', { name: 'Back to top' })).toBeInTheDocument();
    });

    it('scrolls the window to the top on click', () => {
        setScrollY(800);
        const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

        render(<BackToTop />);

        fireEvent.click(screen.getByRole('button', { name: 'Back to top' }));

        // behavior: 'smooth' is scrollBehavior()'s default when jsdom lacks
        // matchMedia — the reduced-motion contract is locked in
        // src/utils/scrollBehavior.test.js.
        expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    });

    // Regression: the fixed .back-to-top button leaked into print output
    // (print.css only hides .no-print / navbar / form chrome, and a fixed
    // element is repeated/rendered by print engines). The no-print utility
    // class is the lock — jsdom does not apply print.css, so the live
    // computed-style probe (docs/test-setup-playbook.md "Print-layout probe")
    // is the visibility verification.
    it('marks the button no-print so the fixed chrome stays out of print output', () => {
        setScrollY(800);

        render(<BackToTop />);

        expect(screen.getByRole('button', { name: 'Back to top' })).toHaveClass('back-to-top', 'no-print');
    });
});