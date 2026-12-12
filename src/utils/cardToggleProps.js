/**
 * The shared keyboard-toggle contract for card headers — the SpellCard /
 * MagicItemCard pattern verified live 2026-12-12 (run 48): `role="button"` +
 * `tabIndex={0}` + `aria-expanded` + Enter/Space `onKeyDown` with
 * `preventDefault` (Space must never scroll the page) + the lane's own toggle
 * as `onClick`.
 *
 * A PURE props builder rather than a hook: list lanes (backgrounds, locations,
 * the 2024 majors) render N cards from ONE component, and rules-of-hooks
 * forbids a hook call inside a map callback — a builder is legal at every call
 * site, so every lane shares the one implementation.
 *
 * Spread the result onto the element that owns the card's toggle: the
 * `.card-header` div itself for whole-header lanes, or the inner toggle
 * `<div>` for lanes whose header also hosts a bookmark checkbox (SpellCard /
 * MagicItemCard / MonsterCard / EquipmentItem). Pass a wrapper when the lane's
 * toggle takes no useful argument or needs `stopPropagation` — the triggering
 * event is forwarded to `onToggle` either way.
 */
export const cardToggleProps = (isExpanded, onToggle) => ({
    role: 'button',
    tabIndex: 0,
    'aria-expanded': isExpanded,
    onClick: onToggle,
    onKeyDown: (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onToggle(event);
        }
    },
});
