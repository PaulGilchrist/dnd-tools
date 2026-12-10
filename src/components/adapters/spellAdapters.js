import { fullAbilityName } from '../../utils/abilityNames';
import { formatStatusEffect } from '../../utils/spellUtils';

/**
 * Normalize a 5e spell into a common data shape
 */
export function normalizeSpell5e(spell) {
    if (!spell) return null;

    return {
         // Basic info
        index: spell.index,
        name: spell.name,
        level: spell.level,
        school: spell.school,
        ritual: spell.ritual,
        castingTime: spell.casting_time,
        range: spell.range,
        components: spell.components,
        // `beast-bond` carries `materials` (plural) where every other spell carries `material`.
        // Tolerant read so that one spell is not silently blank; the quality report still flags it.
        material: spell.material || spell.materials,
        duration: stripConcentrationPrefix(spell.duration, spell.concentration),
        concentration: spell.concentration,
        classes: spell.classes || [],
        // Bug A1: this was hardcoded to [] while 187 of 341 spells carry real subclasses.
        subclasses: spell.subclasses || [],
        areaOfEffect: spell.area_of_effect,
        attackType: spell.attack_type,
        damage: spell.damage,
        // Bug A1: hardcoded null while 105 spells carry `dc`.
        dc: spell.dc,
        savingThrow: spellDCType(spell),
        healAtSlotLevel: spell.heal_at_slot_level,
        upcastAtSlotLevel: spell.upcast_at_slot_level,
        travelMode: spell.travel_mode,
        // Bug A1: hardcoded [] while 4 spells carry status_effects.
        statusEffects: normalizeStatusEffects(spell.status_effects),
        known: spell.known,
        prepared: spell.prepared,
        bookmarked: spell.bookmarked,

         // Description
        description: spell.description || [],
        higherLevel: spell.higher_level,

         // Version metadata
        version: '5e'
     };
}

/**
 * Normalize a 2024 spell into a common data shape
 */
export function normalizeSpell2024(spell) {
    if (!spell) return null;

    return {
         // Basic info
        index: spell.index,
        name: spell.name,
        level: spell.level,
        school: spell.school,
        ritual: spell.ritual,
        castingTime: spell.casting_time,
        range: spell.range,
        components: spell.components || [],
        material: spell.material,
        duration: stripConcentrationPrefix(spell.duration, spell.concentration),
        concentration: spell.concentration,
        classes: spell.classes || [],
        subclasses: spell.subclasses || [],
        areaOfEffect: spell.area_of_effect,
        attackType: spell.attack_type,
        damage: spell.damage,
        dc: spell.dc,
        // Bug A2: read `spell.saving_throw`, a key present on 0 of 394 spells, so the Saving Throw
        // line never rendered. The real shape is `dc: { dc_type, dc_success }`.
        savingThrow: spellDCType(spell),
        healAtSlotLevel: spell.heal_at_slot_level,
        upcastAtSlotLevel: spell.upcast_at_slot_level,
        travelMode: spell.travel_mode,
        statusEffects: normalizeStatusEffects(spell.status_effects),
        known: spell.known,
        prepared: spell.prepared,
        bookmarked: spell.bookmarked,

         // Description
        description: spell.description || [],
        higherLevel: spell.higher_level || [],

         // Version metadata
        version: '2024'
     };
}

/**
 * Drop a leading "Concentration," from the duration string when the spell's concentration flag is set.
 *
 * The 2024 dataset encodes concentration twice — once in the boolean flag and again as a prefix of
 * the duration ("Concentration, up to 1 hour") — while the 5e dataset encodes it only in the flag
 * ("Up to 1 hour"). SpellDetails always prints its own "Concentration," prefix from the flag, so
 * leaving the data's own prefix in place printed the word twice on 164 of 394 2024 spells.
 *
 * @param {string} duration
 * @param {boolean} concentration
 * @returns {string} the duration without the redundant prefix (or the input untouched)
 */
function stripConcentrationPrefix(duration, concentration) {
    if (!concentration || typeof duration !== 'string') return duration;
    return duration.replace(/^concentration,?\s*/i, '');
}

/**
 * Derive the display name of a spell's saving-throw ability from `dc.dc_type`.
 *
 * The data stores the raw abbreviation (`STR`, `DEX`, …); stat blocks print the full name.
 *
 * @param {object} spell
 * @returns {string} '' when the spell has no DC
 */
function spellDCType(spell) {
    const dcType = spell && spell.dc ? spell.dc.dc_type : undefined;
    return dcType ? fullAbilityName(dcType) : '';
}

/**
 * Status effects arrive in mixed casing (`Charmed` and `charmed` on different 5e spells).
 * Normalise to title case so the list reads consistently; the inconsistency is flagged upstream.
 *
 * @param {*} statusEffects
 * @returns {string[]}
 */
function normalizeStatusEffects(statusEffects) {
    if (!Array.isArray(statusEffects)) return [];
    return statusEffects.map(formatStatusEffect).filter(Boolean);
}