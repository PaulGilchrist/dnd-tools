import { scrollBehavior } from '../utils/scrollBehavior';

// Fixed navbar height — the landed card top aligns to this offset (the
// deep-link landing contract); also the "below the navbar line" bound of
// the in-view guard below.
const NAVBAR_OFFSET = 61;

/**
 * True when the card's header is already fully visible below the navbar
 * line — not clipped by the fixed navbar above, and not hanging past the
 * viewport bottom. An in-view header needs no auto-scroll on expansion:
 * scrolling would only shift the page under the user's cursor. Elements
 * without a .card-header descendant (flat lanes like fighting styles) are
 * checked as a whole.
 * @param {HTMLElement} cardElement - The card container element found by id
 * @returns {boolean}
 */
const isHeaderInView = (cardElement) => {
    const header = cardElement.querySelector('.card-header') || cardElement;
    const rect = header.getBoundingClientRect();
    return rect.top >= NAVBAR_OFFSET && rect.bottom <= window.innerHeight;
};

/**
 * Scroll card header to the top of the viewport with smooth behavior
 * (instant under prefers-reduced-motion: reduce — see scrollBehavior)
 * Works for all components by finding the card container and scrolling to it.
 * Skips the scroll entirely when the header is already fully visible below
 * the navbar line (no page jump under the cursor on expansion); the
 * visibility decision runs INSIDE the settle timeout, after the expanded
 * card body has rendered.
 * @param {string} index - The index of the card whose header should scroll into view
 */
export const scrollIntoView = (index) => {
    // Use a longer timeout to ensure the card body has fully rendered
    setTimeout(() => {
        // Try to find the card container by looking for the element with this index as ID
        const cardElement = document.getElementById(index);

        // In-view guard: a header already visible below the navbar line needs
        // no scroll — expansion must not move the page under the cursor
        if (cardElement && !isHeaderInView(cardElement)) {
            // Get the card's position relative to the document
            const rect = cardElement.getBoundingClientRect();
            const scrollTop = window.pageYOffset || document.documentElement.scrollTop;

            // Calculate the scroll position needed to bring the card to the top
            // Add a small offset to account for the fixed navbar (61px)
            const targetScrollTop = scrollTop + rect.top - NAVBAR_OFFSET;

            // Scroll to the calculated position
            window.scrollTo({
                top: targetScrollTop,
                behavior: scrollBehavior()
            });
        }
    }, 300);
};
