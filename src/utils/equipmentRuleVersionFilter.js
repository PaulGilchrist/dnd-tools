// Shared rule-version predicate for the equipment lane. equipment.json is a
// SINGLE dataset whose entries carry an optional `rules` tag ("5e"/"2024");
// the lane (EquipmentItems.jsx) and the command palette index
// (useSearchIndex.js) must gate it IDENTICALLY, so the predicate lives here
// (the bookmarkedFilter.js shared-predicate pattern) — one definition, two
// consumers. `equipment_category === "Tools"` entries are EXEMPT: 33 of the
// 34 "2024"-tagged entries are Tools and render under both versions; the
// only non-Tools versioned entries are the same-named "Potion of healing"
// pair (potion-of-healing-5e / potion-of-healing-2024), so the lane (and
// now the palette) shows exactly one variant per active rule version.

/**
 * Rule-version gate for one equipment entry.
 * Untagged entries (no `rules` field) show under BOTH versions; an entry
 * tagged with the ACTIVE version shows; Tools entries are exempt (show under
 * both); every other non-matching tag is gated out.
 *
 * @param {{rules?: string, equipment_category?: string}} equipmentItem - the equipment entry
 * @param {string} ruleVersion - the ACTIVE rule version ('5e' | '2024')
 * @returns {boolean} whether the entry renders under the active version
 */
export function filterByRuleVersion(equipmentItem, ruleVersion) {
    if (!equipmentItem.rules) {
        return true;
    }
    if (equipmentItem.rules === ruleVersion) {
        return true;
    }
    if (equipmentItem.equipment_category === 'Tools') {
        return true;
    }
    return false;
}