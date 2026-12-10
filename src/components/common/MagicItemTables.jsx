import { TableInfo } from './FieldInfoVariants';

/**
 * Roll tables carried by a magic item.
 *
 * Two row shapes exist in `table_effects` and the columns differ, so they are detected by the
 * presence of `roll_range`:
 *   simple  { roll_range, effect }                             Ammunition of Slaying, Deck of Many Things
 *   rich    { spell_level, rarity, save_dc, attack_bonus }      Enspelled Armor / Staff / Weapon
 *
 * `spell_scroll_details` is a different shape again: two `{ level: value }` maps merged into one
 * level → DC → attack-bonus table.
 *
 * Long effect text wraps inside its cell rather than being truncated (Q2b decision) so nothing is
 * hidden behind a click and the table stays findable in the browser.
 */

const SIMPLE_COLUMNS = [
    { key: 'roll_range', header: 'd100' },
    { key: 'effect', header: 'Effect' },
];

const RICH_COLUMNS = [
    { key: 'spell_level', header: 'Spell Level' },
    { key: 'rarity', header: 'Rarity' },
    { key: 'save_dc', header: 'Save DC' },
    { key: 'attack_bonus', header: 'Attack Bonus' },
];

/**
 * Merge `save_dc_by_level` and `attack_bonus_by_level` into one row list, cantrip first.
 * @param {object} details
 * @returns {Array<{level: string, save_dc: *, attack_bonus: *}>}
 */
const buildScrollRows = (details) => {
    if (!details || typeof details !== 'object') return [];

    const dcMap = details.save_dc_by_level || {};
    const attackMap = details.attack_bonus_by_level || {};

    const levels = new Set([...Object.keys(dcMap), ...Object.keys(attackMap)]);
    const ordered = [...levels].sort((a, b) => {
        if (a === 'cantrip') return -1;
        if (b === 'cantrip') return 1;
        return Number(a) - Number(b);
    });

    return ordered.map((level) => ({
        level,
        save_dc: dcMap[level],
        attack_bonus: attackMap[level],
    }));
};

const SCROLL_COLUMNS = [
    { key: 'level', header: 'Level' },
    { key: 'save_dc', header: 'Save DC' },
    { key: 'attack_bonus', header: 'Attack Bonus' },
];

/**
 * @param {object} props
 * @param {object} props.magicItem - a normalised magic item
 */
function MagicItemTables({ magicItem }) {
    if (!magicItem) return null;

    const tableEffects = Array.isArray(magicItem.tableEffects) ? magicItem.tableEffects : [];
    const scrollRows = buildScrollRows(magicItem.spellScrollDetails);

    if (tableEffects.length === 0 && scrollRows.length === 0) return null;

    // Detect the shape from the first row rather than assuming one shape per file.
    const isRich = tableEffects.length > 0 && tableEffects[0].roll_range === undefined;

    return (
        <div className="magic-item-tables">
            {tableEffects.length > 0 && (
                <TableInfo
                    source={tableEffects}
                    config={{
                        label: isRich ? 'Spell Levels' : 'Roll Table',
                        columns: isRich ? RICH_COLUMNS : SIMPLE_COLUMNS,
                        rowKey: isRich ? 'spell_level' : 'roll_range',
                    }}
                />
            )}

            {scrollRows.length > 0 && (
                <TableInfo
                    source={scrollRows}
                    config={{ label: 'Scroll by Level', columns: SCROLL_COLUMNS, rowKey: 'level' }}
                />
            )}
        </div>
    );
}

export default MagicItemTables;