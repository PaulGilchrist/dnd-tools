/**
 * Config-driven renderers for the *shaped* values that appear across the D&D data files:
 * choice lists, dice pairs, and roll/effect tables.
 *
 * These complement src/components/common/FieldInfo.jsx (scalars) and exist so that plans 01-07 can
 * declare `{ component: ChoiceInfo, config: { … } }` instead of writing a bespoke component per
 * field. See .opencode/plan/dnd-data-coverage/00-foundation-data-coverage.md.
 */
import { renderHtmlContent } from '../../utils/htmlUtils';
import { asDicePair, asList } from '../../utils/fieldFormatters';
import { resolveColumns, rowKeyFor } from '../../utils/fieldRenderers';

/** True when a string carries markup worth sanitising rather than printing literally. */
const looksLikeHtml = (value) => typeof value === 'string' && value.includes('<');

/**
 * Render a cell value, sanitising only when it contains markup.
 * @param {*} value
 * @param {boolean} [forceHtml]
 * @returns {*}
 */
function Cell({ value, forceHtml }) {
    if (value === undefined || value === null || value === '') return '';
    if (forceHtml || looksLikeHtml(value)) {
        return <span dangerouslySetInnerHTML={renderHtmlContent(String(value))} />;
    }
    return value;
}

/**
 * `{ choose: n, from: [...] }` → "Choose n from a, b, c".
 *
 * @param {object} props
 * @param {object} props.source
 * @param {object} props.config - { field, label?, verb?, transform? }
 *   `label` omitted renders no bold heading (for options nested under a feature description).
 *   `transform` maps the `from` list before display (e.g. stripping a category prefix).
 */
function ChoiceInfo({ source, config }) {
    if (!config || !config.field) return null;
    const choice = source ? source[config.field] : undefined;
    if (!choice || typeof choice !== 'object' || !Array.isArray(choice.from) || choice.from.length === 0) {
        return null;
    }

    const verb = config.verb || 'Choose';
    const count = choice.choose === undefined ? '' : `${choice.choose} `;
    const from = typeof config.transform === 'function'
        ? config.transform(choice.from)
        : choice.from;

    return (
        <div>
            {config.label && (<><b>{config.label}:</b>&nbsp;</>)}
            {verb} {count}from {asList(from)}
        </div>
    );
}

/**
 * A list of `{ choose, from }` entries, one line each.
 * Needed because several classes carry more than one proficiency choice (Bard has 2, Monk has 3)
 * and rendering only the first silently drops data.
 *
 * @param {object} props
 * @param {object} props.source
 * @param {object} props.config - { field, label, verb?, separator? }
 */
function ChoiceGroup({ source, config }) {
    if (!config || !config.field) return null;
    const entries = source ? source[config.field] : undefined;
    if (!Array.isArray(entries) || entries.length === 0) return null;

    const verb = config.verb || 'Choose';
    const label = config.label || 'Choices';

    return (
        <div>
            <b>{label}:</b>
            {entries.map((entry, index) => (
                // Config-driven entries can legitimately share identical `from` lists (e.g. two
                // choices drawn from the same option pool), so a content-derived key alone can
                // collide; the index prefix guarantees uniqueness for any entry set. The list is
                // static config data, so positional keys are render-stable here.
                // eslint-disable-next-line react/no-array-index-key
                <div key={`${index}:${asList(entry.from)}`}>
                    {verb} {entry.choose} from {asList(entry.from)}
                </div>
            ))}
        </div>
    );
}

/**
 * A dice pair. The data uses three different key spellings for the same idea, so the keys are
 * configurable:
 *   { dice_count, dice_value }        5e class_specific.martial_arts / sneak_attack
 *   { energy_die_num, energy_die_type }  2024 class_levels.energy
 *   { dice_count, dice_value } nested
 *
 * The dice string itself is delegated to asDicePair so the one-sided shapes are adjudicated in
 * one place (tidy-up item 17/22, mirroring item 15/22): a count with no die size is malformed
 * ("2d") and formats to '' — which this component renders as its absent branch (null), while a
 * bare "d6" (die size, no count) is valid D&D shorthand and still renders. Paired shapes are
 * byte-identical to the previous inline `{count}d{value}` output.
 *
 * @param {object} props
 * @param {object} props.source
 * @param {object} props.config - { field?, label, countKey?, valueKey? }
 */
function DiceInfo({ source, config }) {
    if (!config) return null;
    const dice = config.field ? (source ? source[config.field] : undefined) : source;
    if (!dice || typeof dice !== 'object') return null;

    const countKey = config.countKey || 'dice_count';
    const valueKey = config.valueKey || 'dice_value';
    const diceText = asDicePair(dice, countKey, valueKey);
    if (diceText === '') return null;

    return (
        <div>
            {config.label && (<><b>{config.label}:</b>&nbsp;</>)}
            {diceText}
        </div>
    );
}

/**
 * A roll/effect table. Handles every table shape in the data:
 *   { roll_range, effect }                       wild-magic-surge, table_effects
 *   { min, max, effect }                         2024 majors[].wild_magic_surge_table
 *   { stage, label, description, … }             roar_stages
 *   { spell_level, rarity, save_dc, attack_bonus }  Enspelled items
 *   { "1": "1d6", "5": "2d6" }                   keyed maps are rendered as two columns
 *
 * @param {object} props
 * @param {object} props.source
 * @param {object} props.config - { field?, label?, columns?, rowKey? }
 */
function TableInfo({ source, config }) {
    if (!config) return null;

    const raw = config.field ? (source ? source[config.field] : undefined) : source;
    if (!raw) return null;

    // Keyed-map shape: { "1": "1d6", "5": "2d6", … }
    if (!Array.isArray(raw) && typeof raw === 'object') {
        const entries = Object.entries(raw);
        if (entries.length === 0) return null;
        return (
            <div>
                {config.label && <b>{config.label}:</b>}
                <table className="table table-sm mb-0 field-info-table">
                    <tbody>
                        {entries.map(([key, value]) => (
                            <tr key={key}>
                                <td>{key}</td>
                                <td><Cell value={value} /></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    }

    if (!Array.isArray(raw) || raw.length === 0) return null;

    const columns = resolveColumns(raw, config.columns);
    if (columns.length === 0) return null;
    const rowKey = config.rowKey || columns[0].key;

    return (
        <div>
            {config.label && <b>{config.label}</b>}
            <table className="table table-sm field-info-table">
                <thead>
                    <tr>
                        {columns.map((column) => (
                            <th key={column.key}>{column.header || column.key}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {raw.map((row) => (
                        <tr key={rowKeyFor(row, rowKey, columns)}>
                            {columns.map((column) => (
                                <td key={column.key}>
                                    <Cell value={row ? row[column.key] : undefined} forceHtml={column.html} />
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export { ChoiceInfo, ChoiceGroup, DiceInfo, TableInfo };
