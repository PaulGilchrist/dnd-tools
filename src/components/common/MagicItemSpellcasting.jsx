import { renderHtmlContent } from '../../utils/htmlUtils';

/**
 * The `spell_casting` block.
 *
 * Split out of MagicItemSections, which hit its 300-line limit once the missing fields were added.
 *
 * Fields the old renderer ignored entirely: `spell_name` (34 items — the single spell an item
 * grants, e.g. Amulet of the Planes → "Plane Shift"), `ability` / `skill`, `level`, `range`,
 * `times`, `max_spell_level` and `max_storage_levels`.
 */

/**
 * Scalar `spell_casting` fields beyond save DC / attack bonus / the spell list.
 */
const SPELL_CASTING_FIELDS = [
    ['spell_name', 'Granted Spell'],
    ['level', 'Spell Level'],
    ['range', 'Range'],
    ['times', 'Uses'],
    ['max_spell_level', 'Max Spell Level'],
    ['max_storage_levels', 'Max Storage Levels'],
];

/**
 * One line of `spell_casting.spells`.
 *
 * `spells` is a list of objects on most items but a list of **plain strings** on three
 * (Hag Eye, Helm of Telepathy, Instrument of the Bards). Reading `.name` off a string produced
 * "- undefined (undefined level, undefined charge)".
 */
function spellLine(spell) {
    if (typeof spell === 'string') return `- ${spell}`;

    const details = [];
    if (spell.level !== undefined && spell.level !== null) details.push(`${spell.level} level`);
    if (spell.charge_cost !== undefined && spell.charge_cost !== null) {
        details.push(`${spell.charge_cost} charge${spell.charge_cost > 1 ? 's' : ''}`);
    }
    if (spell.component) details.push(spell.component);

    const suffix = details.length > 0 ? ` (${details.join(', ')})` : '';
    const note = spell.note ? ` — ${spell.note}` : '';
    return `- ${spell.name}${suffix}${note}`;
}

/**
 * @param {object} props
 * @param {object} props.magicItem - a normalised magic item
 */
function SpellCasting({ magicItem }) {
    if (!magicItem.spellCasting) return null;

    const casting = magicItem.spellCasting;
    const { save_dc, attack_bonus, spells, ability, skill } = casting;
    const parts = [];

    if (save_dc) {
        parts.push(`<b>Save DC:</b> ${save_dc}`);
    }
    if (attack_bonus) {
        parts.push(`<b>Spell Attack Bonus:</b> ${attack_bonus}`);
    }
    // `ability` and `skill` are two keys for one idea (Amulet of the Planes: Intelligence / Arcana).
    // Either can be absent on its own, so build the pair from whichever is present.
    const abilityText = [ability, skill].filter((part) => part !== undefined && part !== null && part !== '');
    if (abilityText.length > 0) {
        const [first, second] = abilityText;
        parts.push(`<b>Ability:</b> ${first}${second ? ` (${second})` : ''}`);
    }

    SPELL_CASTING_FIELDS.forEach(([field, label]) => {
        const value = casting[field];
        if (value !== undefined && value !== null && value !== '') {
            parts.push(`<b>${label}:</b> ${value}`);
        }
    });

    if (spells && spells.length > 0) {
        parts.push('<b>Spells:</b>');
        spells.forEach((spell) => parts.push(spellLine(spell)));
    }

    if (parts.length === 0) return null;
    return <div dangerouslySetInnerHTML={renderHtmlContent(parts.join('<br />'))} />;
}

export default SpellCasting;
export { SpellCasting };