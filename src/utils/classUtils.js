// Parse prerequisite objects into a readable string
// Handles feature, level, proficiency, and spell prerequisite types
export function getPrerequisites(prerequisites) {
    if (!prerequisites || prerequisites.length === 0) return '';

    const parts = prerequisites.map((prerequisite) => {
        switch (prerequisite.type) {
            case 'feature':
                // Real data shape (public/data/classes.json) is {index, name, type}; no legacy
                // 'feature:...' string form exists in any data file, so read .name directly.
                return prerequisite.name ? `feature ${prerequisite.name}` : '';
            case 'level':
                return '';
            case 'proficiency':
                // Mirrors the spell branch: no proficiency-type prerequisites exist on disk yet,
                // so the 5e API shape is {index, name, type} — per-API-convention, not observed.
                // The old prerequisite.proficiency.substring(19) hardcoded an offset into a
                // fabricated 'proficiency:...' string that exists in no data file.
                return prerequisite.name ? `proficiency ${prerequisite.name}` : '';
            case 'spell':
                // Mirrors the feature branch: 5e API shape is {index, name, type} (no spell-type
                // prerequisites exist on disk yet, so this shape is per-API-convention, not observed).
                return prerequisite.name ? `spell ${prerequisite.name}` : '';
            default: {
                const key = Object.keys(prerequisite).find(k => k !== 'type');
                return key ? `${prerequisite.type} ${prerequisite[key]}` : '';
            }
        }
    }).filter(Boolean);

    return parts.join(', ');
}

/**
 * Does this class have any spellcasting at all — on its own class levels, or via a subclass /
 * major? Used to decide whether to show `spell_casting_ability`: the data carries a placeholder
 * "Intelligence" on classes that never cast (5e Barbarian), and showing it there is misleading.
 *
 * @param {object} playerClass
 * @returns {boolean}
 */
export function classHasSpellcasting(playerClass) {
    if (!playerClass) return false;

    const levelsCast = (playerClass.class_levels || [])
        .some((level) => level && level.spellcasting);
    if (levelsCast) return true;

    const subclasses = playerClass.subclasses || playerClass.majors || [];
    return subclasses.some((subclass) => subclass && (
        subclass.spellcasting
        || (subclass.class_levels || []).some((level) => level && level.spellcasting)
    ));
}

/**
 * Feature options in the data carry a leading category, e.g. "Fighting Style: Archery" or
 * "Skill: Acrobatics". The surrounding label already names the category, so strip it for display.
 * Entries without a "Word: " prefix (e.g. "Pact of the Chain") are returned unchanged.
 *
 * @param {string[]} options
 * @returns {string[]}
 */
export function stripOptionCategory(options) {
    if (!Array.isArray(options)) return [];
    return options.map((option) => {
        if (typeof option !== 'string') return option;
        const match = option.match(/^[A-Za-z][A-Za-z ]*:\s+(.*)$/);
        return match ? match[1] : option;
    });
}

