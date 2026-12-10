import './CategoryBadge.css';

/**
 * Shared colour-coded category badge (Plan 03, item 2).
 * `tone` selects a campaign-suite token-backed colour class so badges stay
 * theme-aware and visually consistent with dnd-campaign-suite.
 * @param {string} label - Badge text
 * @param {string} tone - Tone key (cantrip/low/mid/high, magic-item-*, feat-type)
 */
function CategoryBadge({ label, tone }) {
    if (!label) {
        return null;
    }
    return <span className={`category-badge tone-${tone}`}>{label}</span>;
}

export default CategoryBadge;