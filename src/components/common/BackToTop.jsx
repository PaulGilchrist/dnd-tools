import { useEffect, useState } from 'react';
import { scrollBehavior } from '../../utils/scrollBehavior';
import './BackToTop.css';

/**
 * Floating back-to-top button that appears once the page is scrolled
 * (Plan 03, item 8) — helpful for the long spell/monster lists.
 */
function BackToTop() {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const onScroll = () => setVisible(window.scrollY > 400);
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    if (!visible) {
        return null;
    }

    return (
        <button
            type="button"
            className="back-to-top no-print"
            aria-label="Back to top"
            onClick={() => window.scrollTo({ top: 0, behavior: scrollBehavior() })}
        >
            <i className="fa-solid fa-angles-up" aria-hidden="true"></i>
        </button>
    );
}

export default BackToTop;