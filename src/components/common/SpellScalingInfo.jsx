import { formatScalingMap, isCharacterLevelMap, formatCharacterLevelMap } from '../../utils/spellUtils';

/**
 * One labelled scaling line, e.g. "Healing: 5 (2nd level), 10 (3rd level), …".
 *
 * Inline rather than a table (Q2 decision): these maps run to 4–9 entries and a table adds real
 * vertical bulk to every healing spell card.
 */
function ScalingLine({ label, map, unit, characterLevels = false }) {
    const text = characterLevels ? formatCharacterLevelMap(map) : formatScalingMap(map, { unit });
    if (!text) return null;

    return (
        <div>
            <b>{label}:</b>&nbsp;{text}
        </div>
    );
}

/**
 * The spell's slot / character-level scaling.
 *
 * Four distinct maps exist in the data and they mean different things, so each gets its own label:
 *   damage.damage_at_slot_level        upcasting a damage spell
 *   damage.damage_at_character_level   Magic-Missile-style scaling (5e only in this data)
 *   heal_at_slot_level                 Cure Wounds / Healing Word style
 *   upcast_at_slot_level               Hold Monster style target scaling
 *
 * `damage_at_slot_level` is not always slot-driven: 18 of the 2024 cantrips store their 1/5/11/17
 * character-level scaling there, keyed from `0`. Rendering that as "At Higher Levels … 0th level"
 * is wrong, so those are labelled as character levels instead. Flagged upstream.
 *
 * @param {object} props
 * @param {object} props.spell - a normalised spell
 */
function SpellScalingInfo({ spell }) {
    if (!spell) return null;

    const damage = spell.damage && typeof spell.damage === 'object' ? spell.damage : {};
    const slotMap = damage.damage_at_slot_level;
    const isCharacterLevels = isCharacterLevelMap(slotMap);

    return (
        <div className="spell-scaling-info">
            {isCharacterLevels ? (
                <ScalingLine label="At Character Levels" map={slotMap} characterLevels />
            ) : (
                <ScalingLine label="At Higher Levels" map={slotMap} />
            )}
            <ScalingLine
                label="At Character Levels"
                map={damage.damage_at_character_level}
                unit="character level"
            />
            <ScalingLine label="Healing" map={spell.healAtSlotLevel} />
            <ScalingLine label="Upcast" map={spell.upcastAtSlotLevel} />
        </div>
    );
}

export default SpellScalingInfo;