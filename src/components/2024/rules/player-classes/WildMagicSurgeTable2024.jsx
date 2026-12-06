import { TableInfo } from '../../../common/FieldInfoVariants';

/**
 * The 2024 Wild Magic sorcery surge table: `Array<{ min, max, effect }>`.
 *
 * The 5e `wild-magic-surge.json` uses `{ range, duration, effect }` instead; TableInfo accepts both
 * shapes, but this component collapses min/max into a single readable "Roll" cell because the
 * 2024 rows are almost always a single d10 result (min === max).
 */
const COLUMNS = [
    { key: 'roll', header: 'Roll' },
    { key: 'effect', header: 'Effect' },
];

function WildMagicSurgeTable2024({ table }) {
    if (!Array.isArray(table) || table.length === 0) return null;

    const rows = table.map((row) => ({
        roll: row.min === row.max ? String(row.min) : `${row.min}-${row.max}`,
        effect: row.effect,
    }));

    return <TableInfo source={rows} config={{ label: 'Wild Magic Surge', columns: COLUMNS }} />;
}

export default WildMagicSurgeTable2024;
