// Parse prerequisite objects into a readable string
// Handles feature, level, proficiency, and Spell prerequisite types
export function getPrerequisites(prerequisites) {
    if (!prerequisites || prerequisites.length === 0) return '';

    const parts = prerequisites.map((prerequisite) => {
        switch (prerequisite.type) {
            case 'feature':
                return `feature ${prerequisite.feature.substring(14)}`;
            case 'level':
                return '';
            case 'proficiency':
                return `proficiency ${prerequisite.proficiency.substring(19)}`;
            case 'Spell':
                return `spell ${prerequisite.spell.substring(12)}`;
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

