import { describe, it, expect, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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
    });

    it('renders nothing at the top of the page', () => {
        setScrollY(0);

        const { container } = render(<BackToTop />);

        expect(container.firstChild).toBeNull();
    });

    it('renders the floating button once scrolled past the 400px threshold', () => {
        setScrollY(800);

        render(<BackToTop />);

        expect(screen.getByRole('button', { name: 'Back to top' })).toBeInTheDocument();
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